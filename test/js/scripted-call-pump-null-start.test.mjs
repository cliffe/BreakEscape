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
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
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

// ---- R1 fixes: cap, spent beforeOpen, interrupt branch, held bookkeeping, combat-exempt order ----

const queued = (t) => t.m._scriptedCallQueue.map(q => q.npcId);

test('a start that always fails is dropped after 3 tries, one warning, and the next queued call then opens', () => {
    const t = setup([null, null, null, 'ok']);
    const warns = [];
    const realWarn = console.warn;
    console.warn = (...a) => warns.push(a.join(' '));
    try {
        t.m._scriptedCallQueue.push(conv('a', { label: 'knot_a' }), conv('b'));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(queued(t), ['a', 'b'], 'put back after the 1st failure');
        t.runDue();
        assert.deepEqual(queued(t), ['a', 'b'], 'put back after the 2nd');
        t.runDue();
        assert.deepEqual(queued(t), ['b'], 'dropped on the 3rd');
        assert.equal(warns.length, 1);
        assert.ok(warns[0].includes('a') && warns[0].includes('knot_a'), 'the warning names the npc and knot');
        t.runDue();
        assert.deepEqual(t.starts, ['a', 'a', 'a', 'b'], 'b opens next');
        assert.deepEqual(queued(t), []);
    } finally { console.warn = realWarn; t.restore(); }
});

test('a start that throws counts the same: dropped after 3', () => {
    const t = setup([]);
    t.fw.startMinigame = () => { throw new Error('bad scene'); };
    try {
        t.m._scriptedCallQueue.push(conv('a'));
        t.m._pumpScriptedCallQueue();
        for (let k = 0; k < 6; k++) t.runDue();
        assert.deepEqual(queued(t), []);
    } finally { t.restore(); }
});

test('a KO-time refusal is put back without counting towards the cap', () => {
    const t = setup([null, null, null, null, null, 'ok']);
    const real = t.fw.startMinigame;
    t.fw.startMinigame = function (...a) { window.playerIsKnockedOut = () => true; return real.apply(this, a); };
    try {
        const a = conv('a');
        t.m._scriptedCallQueue.push(a);
        t.m._pumpScriptedCallQueue();
        for (let k = 0; k < 5; k++) {
            window.playerIsKnockedOut = () => false;     // the player is back up for the next tick
            t.runDue();
            assert.deepEqual(queued(t), ['a'], `still queued after KO refusal ${k + 1}`);
        }
        assert.equal(a._startFails, undefined, 'none counted');
        t.fw.startMinigame = real;
        window.playerIsKnockedOut = () => false;
        t.runDue();
        assert.deepEqual(queued(t), []);
        assert.equal(t.m._scriptedCall?.npcId, 'a');
    } finally { delete window.playerIsKnockedOut; t.restore(); }
});

test('the put-back does not re-run a spent beforeOpen: a latch-guarded opening still opens on the retry', () => {
    const t = setup([null, 'ok']);
    try {
        let latch = false, opened = 0;
        t.m._scriptedCallQueue.push(conv('brief', {
            beforeOpen: () => { if (latch) return false; latch = true; },   // m01's briefing_played shape
            onStart: () => { opened++; },
        }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        t.runDue();
        assert.deepEqual(t.starts, ['brief', 'brief']);
        assert.equal(opened, 1, 'opened once, not dropped by its own latch');
    } finally { t.restore(); }
});

test('the put-back keeps the validity recheck: a conversation that has gone invalid is dropped on the retry', () => {
    const t = setup([null, 'ok']);
    try {
        let valid = true;
        t.m._scriptedCallQueue.push(conv('a', { recheck: () => valid, beforeOpen: () => undefined }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        valid = false;
        t.runDue();
        assert.deepEqual(t.starts, ['a'], 'not started again');
        assert.deepEqual(queued(t), []);
    } finally { t.restore(); }
});

test('the interrupt branch: a null start after closing the open minigame puts the conversation back; the retry opens it', () => {
    const t = setup([null, 'ok']);
    try {
        t.fw.currentMinigame = { type: 'notes', params: {}, _ending: false };
        t.m._scriptedCallQueue.push(conv('a', { interrupt: true }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(t.starts, ['a']);
        assert.deepEqual(queued(t), ['a']);
        assert.equal(t.m._scriptedCall, null);
        t.runDue();
        assert.deepEqual(t.starts, ['a', 'a']);
        assert.deepEqual(queued(t), []);
    } finally { t.restore(); }
});

test('combat-held: a put-back sets combatHeld back to true and the held list is saved with it', () => {
    const t = setup([null, 'ok']);
    const store = {};
    window.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
    window.breakEscapeConfig = { gameId: 7 };
    const key = 'be_held_conversations:7';
    try {
        const a = conv('a', { combatHeld: true, heldKey: { npcId: 'a', handler: 1 } });
        t.m._scriptedCallQueue.push(a);
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(queued(t), ['a']);
        assert.equal(a.combatHeld, true, 'back in the hold');
        assert.equal(JSON.parse(store[key])[0].npcId, 'a', 'saved again');
        t.runDue();
        assert.deepEqual(queued(t), []);
        assert.equal(a.combatHeld, false, 'left the hold on the good start');
        assert.equal(store[key], undefined, 'nothing left to save');
    } finally { delete window.localStorage; delete window.breakEscapeConfig; t.restore(); }
});

test('combat: a combat-exempt conversation behind held ones goes first and, on a null start, goes back behind them', () => {
    const t = setup([null, 'ok']);
    window.playerInCombat = () => true;
    try {
        t.m._scriptedCallQueue.push(conv('held1', { combatHeld: true }), conv('held2', { combatHeld: true }), conv('ko', { combatExempt: true }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(t.starts, ['ko'], 'the exempt one is tried first');
        assert.deepEqual(queued(t), ['held1', 'held2', 'ko'], 'put back at its own index, held ones keep their order');
        t.runDue();
        assert.deepEqual(t.starts, ['ko', 'ko']);
        assert.deepEqual(queued(t), ['held1', 'held2']);
    } finally { delete window.playerInCombat; t.restore(); }
});

// ---- delta review m1 / N2: the new drop paths run onDrop once, as every other drop path does ----

test('the cap drop runs onDrop once (a person-chat style onDrop restores a knot)', () => {
    const t = setup([null, null, null, 'ok']);
    try {
        const npc = { currentKnot: 'B' };
        let drops = 0;
        t.m._scriptedCallQueue.push(conv('a', { onDrop: () => { drops++; npc.currentKnot = 'A'; } }), conv('b'));
        t.m._pumpScriptedCallQueue();
        for (let n = 0; n < 5; n++) t.runDue();
        assert.deepEqual(t.starts, ['a', 'a', 'a', 'b']);
        assert.equal(drops, 1, 'onDrop ran once');
        assert.equal(npc.currentKnot, 'A', 'the knot is restored');
    } finally { t.restore(); }
});

test('a put-back whose recheck fails runs onDrop once', () => {
    const t = setup([null, 'ok']);
    try {
        let valid = true, drops = 0;
        t.m._scriptedCallQueue.push(conv('a', { recheck: () => valid, onDrop: () => { drops++; } }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        valid = false;
        t.runDue();
        t.runDue();
        assert.deepEqual(t.starts, ['a'], 'not started again');
        assert.equal(drops, 1, 'onDrop ran once');
        assert.deepEqual(queued(t), []);
    } finally { t.restore(); }
});

test('a throwing recheck on the put-back counts as valid, and a throwing onDrop is swallowed', () => {
    const t = setup([null, 'ok']);
    try {
        t.m._scriptedCallQueue.push(conv('a', { recheck: () => { throw new Error('boom'); } }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        t.runDue();
        assert.deepEqual(t.starts, ['a', 'a'], 'the retry opened it');
    } finally { t.restore(); }
    const u = setup([null, null, null]);
    try {
        u.m._scriptedCallQueue.push(conv('a', { onDrop: () => { throw new Error('boom'); } }));
        u.m._pumpScriptedCallQueue();
        for (let n = 0; n < 4; n++) u.runDue();
        assert.deepEqual(queued(u), [], 'still dropped');
    } finally { u.restore(); }
});

// ---- the direct paths: a refused first start from _queueScriptedConversation itself (at once, or after
// the start delay) used to null _scriptedCall and call onStart(null), and the call was gone. It now goes
// to the head of the queue under the pump's rules (_attemptScriptedStart) ----

const direct = (npcId, delayMs, extra = {}) => conv(npcId, { label: `ev_${npcId}`, knot: `k_${npcId}`, startDelayMs: delayMs, ...extra });
const live = (t) => t.timers.filter(x => x.live);
// Run the start-delay timer (ms = delay) when there is one, so the direct delayed open happens
const runDelay = (t, ms) => { const d = live(t).filter(x => x.ms === ms); d.forEach(x => { x.live = false; x.cb(); }); return d.length; };

for (const [path, delay] of [['immediate', 0], ['delayed', 500]]) {
    test(`${path} path: a KO landing inside startMinigame puts it at the head; while still in the page it arrives once when the KO flag clears`, () => {
        const t = setup([null, 'ok']);
        const real = t.fw.startMinigame;
        t.fw.startMinigame = function (...a) { window.playerIsKnockedOut = () => true; return real.apply(this, a); };
        try {
            const started = [];
            const c = direct('hax', delay, { onStart: (s) => started.push(!!s) });
            t.m._queueScriptedConversation(c);
            if (delay) { assert.deepEqual(t.starts, [], 'nothing before the delay'); assert.equal(runDelay(t, delay), 1); }
            assert.deepEqual(t.starts, ['hax'], 'the first start was tried');
            assert.deepEqual(queued(t), ['hax'], 'at the head of the queue');
            assert.deepEqual(started, [], 'no onStart for the refused start');
            assert.equal(t.m._scriptedCall, null);
            assert.equal(c._startFails, undefined, 'a KO refusal is not counted');
            t.fw.startMinigame = real;
            t.runDue();                                     // still knocked out: the pump waits
            assert.deepEqual(t.starts, ['hax']);
            window.playerIsKnockedOut = () => false;        // back up
            t.runDue();
            assert.deepEqual(t.starts, ['hax', 'hax']);
            assert.deepEqual(queued(t), []);
            assert.deepEqual(started, [true], 'exactly one onStart, with the real start');
            assert.equal(t.m._scriptedCall?.npcId, 'hax');
            t.fw.currentMinigame = null;                    // the player reads it to the end and closes it
            for (let n = 0; n < 4; n++) t.runDue();
            assert.deepEqual(t.starts, ['hax', 'hax'], 'it does not come back after the close');
        } finally { delete window.playerIsKnockedOut; t.restore(); }
    });

    test(`${path} path: a null start that is not a KO is counted; the retry waits while a minigame is open and opens when it closes`, () => {
        const t = setup([]);
        // startMinigame never refuses because a minigame is open (it closes it); a real non-KO null is an
        // unregistered scene. The stub leaves a minigame open so the retry has something to wait behind.
        let race = true;
        t.fw.startMinigame = function (type, c, params) {
            t.starts.push(params.npcId);
            if (race) { race = false; this.currentMinigame = { type: 'notes', params: {}, _ending: false }; return null; }
            this.currentMinigame = { type, params, _ending: false };
            return this.currentMinigame;
        };
        try {
            let n = 0;
            const c = direct('vic', delay, { onStart: () => { n++; } });
            t.m._queueScriptedConversation(c);
            if (delay) runDelay(t, delay);
            assert.deepEqual(queued(t), ['vic']);
            assert.equal(n, 0);
            assert.equal(c._startFails, 1, 'counted: not a KO');
            t.runDue(); t.runDue();
            assert.deepEqual(t.starts, ['vic'], 'waits while the other minigame is open');
            t.fw.currentMinigame = null;
            t.runDue();
            assert.deepEqual(t.starts, ['vic', 'vic']);
            assert.deepEqual(queued(t), []);
            assert.equal(n, 1, 'one onStart');
        } finally { t.restore(); }
    });

    test(`${path} path: a second trigger while it waits is deduped; it plays once`, () => {
        const t = setup([null, 'ok', 'ok']);
        try {
            let n = 0, undone = 0;
            const make = () => direct('hax', delay, { onStart: () => { n++; }, undoTrigger: () => { undone++; } });
            t.m._queueScriptedConversation(make());
            if (delay) runDelay(t, delay);
            assert.deepEqual(queued(t), ['hax']);
            t.m._queueScriptedConversation(make());         // the same event again while it waits
            assert.deepEqual(queued(t), ['hax'], 'not queued twice');
            assert.equal(undone, 1, 'the repeat gave its trigger back');
            for (let k = 0; k < 4; k++) t.runDue();
            assert.deepEqual(t.starts, ['hax', 'hax']);
            assert.equal(n, 1);
        } finally { t.restore(); }
    });

    test(`${path} path: three failed starts drop it with one onDrop and no onStart`, () => {
        const t = setup([null, null, null, 'ok']);
        try {
            let drops = 0, n = 0;
            t.m._queueScriptedConversation(direct('a', delay, { onDrop: () => { drops++; }, onStart: () => { n++; } }));
            if (delay) runDelay(t, delay);
            for (let k = 0; k < 5; k++) t.runDue();
            assert.deepEqual(t.starts, ['a', 'a', 'a']);
            assert.deepEqual(queued(t), []);
            assert.equal(drops, 1);
            assert.equal(n, 0);
        } finally { t.restore(); }
    });

    test(`${path} path: an auto-challenge (dropIfBusy) whose start fails is dropped with onDrop, not queued`, () => {
        const t = setup([null, 'ok']);
        try {
            let drops = 0, n = 0;
            t.m._queueScriptedConversation(direct('guard', delay, { dropIfBusy: true, onDrop: () => { drops++; }, onStart: () => { n++; } }));
            if (delay) runDelay(t, delay);
            assert.deepEqual(queued(t), []);
            for (let k = 0; k < 3; k++) t.runDue();
            assert.deepEqual(t.starts, ['guard'], 'never tried again');
            assert.equal(drops, 1);
            assert.equal(n, 0, 'onStart(null) no longer runs');
        } finally { t.restore(); }
    });

    test(`${path} path: a spent beforeOpen latch is not re-run; a beforeOpen false start stays dropped`, () => {
        const t = setup([null, 'ok']);
        try {
            let latchRuns = 0;
            const started = [];
            t.m._queueScriptedConversation(direct('brief', delay, {
                beforeOpen: () => { latchRuns++; if (latchRuns > 1) return false; window.gameState.globalVariables.brief_played = true; },
                onStart: (s) => { started.push(!!s); },
            }));
            if (delay) runDelay(t, delay);
            t.runDue();
            assert.equal(latchRuns, 1, 'beforeOpen ran once');
            assert.deepEqual(t.starts, ['brief', 'brief'], 'retried');
            assert.deepEqual(started, [true], 'and it still opened on the retry, one onStart');
        } finally { delete window.gameState.globalVariables.brief_played; t.restore(); }
        const u = setup(['ok']);
        try {
            u.m._queueScriptedConversation(direct('x', delay, { beforeOpen: () => false }));
            if (delay) runDelay(u, delay);
            for (let k = 0; k < 3; k++) u.runDue();
            assert.deepEqual(u.starts, []);
            assert.deepEqual(queued(u), []);
        } finally { u.restore(); }
    });

    test(`${path} path: a start that throws goes back to the head and opens on the retry`, () => {
        const t = setup([]);
        let threw = false;
        t.fw.startMinigame = function (type, c, params) {
            t.starts.push(params.npcId);
            if (!threw) { threw = true; throw new Error('scene failed to load'); }
            this.currentMinigame = { type, params, _ending: false };
            return this.currentMinigame;
        };
        try {
            let n = 0;
            t.m._queueScriptedConversation(direct('a', delay, { onStart: () => { n++; } }));
            if (delay) runDelay(t, delay);
            assert.deepEqual(queued(t), ['a']);
            t.runDue();
            assert.deepEqual(t.starts, ['a', 'a']);
            assert.equal(n, 1);
        } finally { t.restore(); }
    });

    test(`${path} path: the toast hold is armed once for the first start, never re-armed by the retries`, () => {
        const t = setup([null, null, 'ok']);
        const expects = [];
        let holds = 0;
        window.expectPanelWithin = (ms) => expects.push(ms);
        window.holdRecentNotifications = () => { holds++; };
        try {
            t.m._queueScriptedConversation(direct('a', delay));
            if (delay) runDelay(t, delay);
            for (let k = 0; k < 3; k++) t.runDue();
            assert.equal(t.starts.length, 3);
            assert.deepEqual(expects, [delay + 1000], 'one bounded expectation, which lapses by itself');
            assert.equal(holds, 1);
        } finally { delete window.expectPanelWithin; delete window.holdRecentNotifications; t.restore(); }
    });
}

test('delayed interrupt path: a refused start after closing the player\'s minigame goes to the head; it opens once', () => {
    const t = setup([null, 'ok']);
    try {
        let n = 0;
        t.m._queueScriptedConversation(direct('ghost', 500, { interrupt: true, onStart: () => { n++; } }));
        t.fw.currentMinigame = { type: 'pc', params: {}, _ending: false };   // the player opens a PC in the delay
        runDelay(t, 500);
        assert.deepEqual(t.starts, ['ghost']);
        assert.deepEqual(queued(t), ['ghost']);
        assert.equal(n, 0);
        t.runDue();
        assert.deepEqual(t.starts, ['ghost', 'ghost']);
        assert.equal(n, 1);
        assert.deepEqual(queued(t), []);
    } finally { t.restore(); }
});

test('a reload while it waits: the held list is saved as for any queued call (only fight-held ones)', () => {
    const t = setup([null, 'ok']);
    const store = {};
    let writes = 0;
    window.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { writes++; store[k] = v; }, removeItem: (k) => { delete store[k]; } };
    window.breakEscapeConfig = { gameId: 9 };
    try {
        t.m._queueScriptedConversation(direct('a', 0, { heldKey: { npcId: 'a', eventPattern: 'ev_a', handlerIndex: 0 } }));
        assert.deepEqual(queued(t), ['a']);
        assert.equal(writes, 0, 'not fight-held: nothing saved, as for a call queued behind another');
        assert.equal(store['be_held_conversations:9'], undefined);
    } finally { delete window.localStorage; delete window.breakEscapeConfig; t.restore(); }
});
