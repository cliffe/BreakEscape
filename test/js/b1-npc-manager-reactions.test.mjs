// B1: npc-manager.js marks a bark mapping parked behind a minigame as a due reaction, turns the mark
// into a token when it fires, and hands the token to the bark. Run with: node --test test/js/b1-npc-manager-reactions.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'b1-npc-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

function setup(mapping, { real = false, handler = null } = {}) {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    const shown = [];
    const barkSystem = { showBark: (p) => shown.push(p) };
    const m = new NPCManager(makeDispatcher(), barkSystem);
    m.npcs.set('mole', { id: 'mole', npcType: 'person', displayName: 'Mole', storyPath: 'mole.json' });
    const calls = [];
    if (!real) {
        m._handleEventMapping = (npcId, pattern, config, data, token) => { calls.push({ pattern, token }); handler?.(token); };
    }
    m._setupEventMappings('mole', [mapping]);
    const runDue = () => { const due = timers.filter(t => t.live); due.forEach(t => { t.live = false; t.cb(); }); return due; };
    const restore = () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; delete window.MinigameFramework; delete window.askCue; };
    return { m, timers, calls, shown, runDue, restore };
}
const base = { eventPattern: 'global_variable_changed:kit_defend_done', cooldown: 0, delayMs: 1500, bark: 'Nice catch.' };
const openKiosk = () => { window.MinigameFramework = { currentMinigame: { x: 1 } }; };
const closeKiosk = () => { window.MinigameFramework = { currentMinigame: null }; };
const emit = (t) => t.m.eventDispatcher.emit(base.eventPattern, {});

test('a bark mapping armed inside a minigame with delayMs 5000 or less is marked at scheduling', () => {
    const t = setup({ ...base });
    try { openKiosk(); emit(t); assert.equal(t.m.dueReactions(), 1); } finally { t.restore(); }
});

test('not marked: delayMs over 5000, a conversation mapping, no minigame open, no bark, whenPerceivable out of view', () => {
    for (const [label, mapping, prep] of [
        ['long delay', { ...base, delayMs: 6000 }, openKiosk],
        ['conversation', { ...base, bark: undefined, conversationMode: 'person-chat', knot: 'k' }, openKiosk],
        ['no minigame', { ...base }, closeKiosk],
        ['setVisible only', { ...base, bark: undefined, setVisible: true }, openKiosk],
        ['out of view', { ...base, whenPerceivable: true }, () => { openKiosk(); window.askCue = { perceivable: () => false }; }]
    ]) {
        const t = setup(mapping);
        try { prep(); emit(t); assert.equal(t.m.dueReactions(), 0, label); } finally { t.restore(); }
    }
});

test('a mapping in view when armed is marked; a whenPerceivable re-arm clears the mark', () => {
    const t = setup({ ...base, whenPerceivable: true });
    try {
        openKiosk(); window.askCue = { perceivable: () => true };
        emit(t);
        assert.equal(t.m.dueReactions(), 1);
        closeKiosk();
        window.askCue = { perceivable: () => false };
        t.runDue();
        assert.equal(t.m.dueReactions(), 0, 'the NPC left view: no longer a reaction');
        assert.equal(t.calls.length, 0);
    } finally { t.restore(); }
});

test('a mark set at a minigame re-arm, then turned into a token on fire', () => {
    const t = setup({ ...base, delayMs: 6000 });
    try {
        openKiosk(); emit(t);
        assert.equal(t.m.dueReactions(), 0);
        t.runDue();   // delay up, kiosk still open: re-arm marks it
        assert.equal(t.m.dueReactions(), 1);
        closeKiosk();
        t.runDue();
        assert.equal(t.calls.length, 1);
        assert.ok(t.calls[0].token, 'fired with a token');
        assert.equal(t.m._dueMarks.size, 0, 'the mark is gone');
        assert.equal(t.m.dueReactions(), 0, 'the token settled unclaimed in the finally (the stub never claimed it)');
    } finally { t.restore(); }
});

test('an unmarked firing carries no token', () => {
    const t = setup({ ...base });
    try { closeKiosk(); emit(t); t.runDue(); assert.equal(t.calls[0].token, null); } finally { t.restore(); }
});

test('a throw in _handleEventMapping settles the token unclaimed', () => {
    const t = setup({ ...base }, { handler: () => { throw new Error('boom'); } });
    try {
        openKiosk(); emit(t); closeKiosk();
        assert.throws(() => t.runDue());
        assert.equal(t.m.dueReactions(), 0);
    } finally { t.restore(); }
});

test('a claimed token stays unsettled after fire() returns', () => {
    let token;
    const t = setup({ ...base }, { handler: (tk) => { token = tk; tk.claim(); } });
    try {
        openKiosk(); emit(t); closeKiosk(); t.runDue();
        assert.equal(token.settled, false);
        assert.equal(t.m.dueReactions(), 1);
        token.settle('heard');
        assert.equal(t.m.dueReactions(), 0);
    } finally { t.restore(); }
});

test('cancel and destroy settle marks and tokens', () => {
    const t = setup({ ...base });
    try {
        openKiosk(); emit(t);
        assert.equal(t.m.dueReactions(), 1);
        t.m._cancelDelayedMappings('mole');
        assert.equal(t.m.dueReactions(), 0);
        const tok = t.m._makeReactionToken('mole');
        tok.claim();
        assert.equal(t.m.dueReactions(), 1);
        t.m.destroy();
        assert.equal(tok.settled, true);
        assert.equal(t.m.dueReactions(), 0);
    } finally { t.restore(); }
});

test('a direct bark carries the token to showBark on the payload and leaves it claimed', () => {
    const t = setup({ ...base }, { real: true });
    try {
        openKiosk(); emit(t); closeKiosk();
        t.runDue();
        assert.equal(t.shown.length, 1);
        const tok = t.shown[0].dueReaction;
        assert.ok(tok);
        assert.equal(tok.claimed, true);
        assert.equal(tok.settled, false);
        assert.equal(t.m.dueReactions(), 1);
    } finally { t.restore(); }
});

test('an early return in _handleEventMapping (the condition no longer holds at fire time) settles unclaimed', () => {
    const t = setup({ ...base }, { real: true });
    try {
        openKiosk(); emit(t);
        assert.equal(t.m.dueReactions(), 1);
        closeKiosk();
        t.m._mappingWouldFire = () => ({ fire: false, reason: 'condition false' });
        t.runDue();
        assert.equal(t.shown.length, 0);
        assert.equal(t.m.dueReactions(), 0, 'settled unclaimed by fire()');
    } finally { t.restore(); }
});

test('a knot bark claims before its first await; no text, an error and a barkDelay lapse settle', async () => {
    const t = setup({ ...base, bark: undefined, knot: 'ca17_react' }, { real: true });
    try {
        const tok = t.m._makeReactionToken('mole');
        t.m.storyCache.set('mole.json', {});
        const p = t.m._showBarkFromKnot('mole', t.m.npcs.get('mole'), 'ca17_react', 'x', () => true, null, tok);
        assert.equal(tok.claimed, true, 'claimed synchronously, before the story load');
        await p;
        assert.equal(tok.settled, true, 'a story that fails to load settles');
    } finally { t.restore(); }
    const u = setup({ ...base });
    try {
        const tok = u.m._makeReactionToken('mole');
        let shown = false;
        u.m._delayBark('mole', 1000, () => { shown = true; }, () => false, tok);
        assert.equal(tok.claimed, true);
        u.runDue();
        assert.equal(shown, false);
        assert.equal(tok.settled, true, 'dropped as no longer valid');
    } finally { u.restore(); }
});

test('opensNothing is shared with firesDuringMinigame', () => {
    assert.equal(NPCManager.opensNothing({ bark: 'x' }), true);
    assert.equal(NPCManager.opensNothing({ conversationMode: 'person-chat' }), false);
    assert.equal(NPCManager.opensNothing({ actions: [{ type: 'confirm_action' }] }), false);
    assert.equal(NPCManager.firesDuringMinigame({ fireDuringMinigame: true, bark: 'x' }), true);
    assert.equal(NPCManager.firesDuringMinigame({ bark: 'x' }), false);
});

test('a walkIn mapping claims before returning; a cancelled walk-in settles cancelled, an arrival speaks', async () => {
    for (const [how, speaks] of [['cancelled', false], ['arrived', true]]) {
        const t = setup({ ...base, walkIn: true }, { real: true });
        try {
            let resolveWalk;
            window.npcBehaviorManager = { walkNPCIn: () => new Promise((r) => { resolveWalk = r; }), setNPCVisible() {} };
            openKiosk(); emit(t); closeKiosk();
            t.runDue();
            assert.equal(t.m.dueReactions(), 1, 'claimed and waiting on the walk-in');
            assert.equal(t.shown.length, 0);
            resolveWalk(how);
            await new Promise((r) => setImmediate(r));
            if (speaks) { assert.equal(t.shown.length, 1); assert.ok(t.shown[0].dueReaction); }
            else { assert.equal(t.shown.length, 0); assert.equal(t.m.dueReactions(), 0, 'settled cancelled'); }
        } finally { delete window.npcBehaviorManager; t.restore(); }
    }
});

test('m1: a whenPerceivable re-arm behind the kiosk while the NPC is out of view leaves no mark', () => {
    const t = setup({ ...base, delayMs: 6000, whenPerceivable: true });
    try {
        openKiosk(); window.askCue = { perceivable: () => false };
        emit(t);
        t.runDue();   // delay up, kiosk still open, NPC out of view
        assert.equal(t.m.dueReactions(), 0, 'not marked while out of view');
        window.askCue = { perceivable: () => true };
        t.runDue();   // now in view, kiosk still open: marked
        assert.equal(t.m.dueReactions(), 1);
    } finally { t.restore(); }
});

test('m2: expireReactions settles live tokens and clears marks', () => {
    const t = setup({ ...base });
    try {
        openKiosk(); emit(t);
        const tok = t.m._makeReactionToken('mole');
        assert.equal(t.m.dueReactions(), 2);
        t.m.expireReactions('cap');
        assert.equal(t.m.dueReactions(), 0);
        assert.equal(tok.settled, true);
    } finally { t.restore(); }
});

test('m3: reactionVoicePlaying is true only while a live token flags its voice', () => {
    const t = setup({ ...base });
    try {
        const tok = t.m._makeReactionToken('mole');
        assert.equal(t.m.reactionVoicePlaying(), false);
        tok.voicePlaying = true;
        assert.equal(t.m.reactionVoicePlaying(), true);
        tok.settle('heard');
        assert.equal(t.m.reactionVoicePlaying(), false);
    } finally { t.restore(); }
});
