// Step-away ask cue (systems/ask-cue.js): perceivable gate, toast and marker, the mapping hold in
// npc-manager.js, the shared 45 s reply window in every shell, and a bark held behind a minigame.
// Copy list: ask-cue.js (no imports), npc-manager.js (npc-los, phone-chat-speaker), npc-barks.js (imports stubbed).
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const rd = (p) => readFileSync(join(js, p), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'ask-cue-test-'));
writeFileSync(join(dir, 'ask-cue.mjs'), rd('systems/ask-cue.js'));
writeFileSync(join(dir, 'npc-los.mjs'), rd('systems/npc-los.js'));
writeFileSync(join(dir, 'talk-busy.mjs'), rd('systems/talk-busy.js'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), rd('systems/timed-text-hold.js'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), rd('minigames/phone-chat/phone-chat-speaker.js'));
writeFileSync(join(dir, 'npc-manager.mjs'), rd('systems/npc-manager.js').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
writeFileSync(join(dir, 'npc-barks.mjs'), `
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s, releaseHeldBarks = () => {};
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => false;
const barkSource = ({ npcType, channel }) => channel || (npcType === 'phone' ? 'phone' : 'speech');
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
class TTSManager {}
` + rd('systems/npc-barks.js').replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));

globalThis.window = { gameState: { globalVariables: {} } };
const { awayStep, awayPaused, playerNear, AWAY_MS, AWAY_RANGE_PX, askPerceivable, askInView, askToastText, AskCue, DEFAULT_REPLY_MS, MARKER, markerPosition, headRowsFor } = await import(pathToFileURL(join(dir, 'ask-cue.mjs')).href);
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

test('perceivable: not while a minigame is open; needs the colleague on camera or in the player room', () => {
    const f = { hasSprite: true, npcRoom: 'r1', playerRoom: 'r1', minigameOpen: false, onCamera: true };
    assert.equal(askPerceivable(f), true);
    assert.equal(askPerceivable({ ...f, minigameOpen: true }), false, 'a conversation or minigame is open');
    assert.equal(askPerceivable({ ...f, onCamera: false, playerRoom: 'r2' }), false, 'off camera, another room');
    assert.equal(askPerceivable({ ...f, onCamera: false }), true, 'off camera but the same room');
    assert.equal(askPerceivable({ ...f, hasSprite: false }), false, 'no sprite');
    assert.equal(askPerceivable(null), true, 'no bubble layer to ask');
});

test('the toast is built from the display name, and the default window is 45 s', () => {
    assert.equal(askToastText('Darren Price'), 'Darren Price is asking you something');
    assert.equal(askToastText(''), 'Someone is asking you something');
    assert.equal(DEFAULT_REPLY_MS, 45000);
});

test('fire: a toast naming the colleague and a marker that goes on the conversation closing, and hides under a minigame', () => {
    const handlers = new Map(); const toasts = []; const gfx = [];
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible(v) { g.vis = v; return g; }, destroy() { g.dead = true; },
        fillStyle() { return g; }, fillRect() { return g; } };
    gfx.push(g);
    const sprite = { x: 100, y: 200, depth: 5, displayHeight: 48, active: true, scene: { add: { graphics: () => g },
        events: { on: (n, f) => handlers.set(n, f), off: (n) => handlers.delete(n) }, time: { now: 0 } } };
    const bus = new Map();
    Object.assign(window, { npcManager: { getNPC: () => ({ displayName: 'Darren Price' }) }, npcBehaviorManager: { getBehavior: () => ({ sprite }) },
        showNotification: (m, t, ti) => toasts.push([m, t, ti]),
        eventDispatcher: { on: (n, f) => bus.set(n, f), off: (n) => bus.delete(n) } });
    const cue = new AskCue();
    assert.equal(cue.fire('kit_darren_price'), 'Darren Price is asking you something');
    assert.equal(toasts[0][0], 'Darren Price is asking you something');
    assert.ok(cue.markers.has('kit_darren_price'));
    window.MinigameFramework = { currentMinigame: {} };
    handlers.get('postupdate')();
    assert.equal(g.vis, false, 'hidden while a panel is open');
    delete window.MinigameFramework;
    handlers.get('postupdate')();
    assert.equal(g.vis, true);
    bus.get('conversation_closed:kit_darren_price')();
    assert.equal(g.dead, true);
    assert.equal(cue.markers.size, 0);
    for (const k of ['npcManager', 'npcBehaviorManager', 'showNotification', 'eventDispatcher']) delete window[k];
});

function setupMapping(mapping) {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    const handlers = [];
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('d', { id: 'd', npcType: 'person' });
    m._handleEventMapping = (npcId, pattern) => handlers.push(pattern);
    m._setupEventMappings('d', [mapping]);
    return { m, timers, handlers, restore() { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; delete window.askCue; delete window.MinigameFramework; } };
}
const mk = (cfg) => ({ eventPattern: 'x_there', onceOnly: true, delayMs: 5500, ...cfg });

test('clock start: a whenPerceivable ask waits (retrying every 500 ms) until it can be noticed, then fires; a plain delayed mapping does not wait', () => {
    window.askCue = { perceivable: () => false };
    const t = setupMapping(mk({ whenPerceivable: true, askCue: true, setGlobal: { kit_x_asked: true } }));
    try {
        const cfg = t.m._buildMappingConfig(mk({ whenPerceivable: true, askCue: true }), 0);
        assert.equal(cfg.whenPerceivable, true); assert.equal(cfg.askCue, true);
        t.m._scheduleDelayedMapping('d', 'x_there', cfg, {});
        const run = () => { const due = t.timers.filter(x => x.live); due.forEach(x => { x.live = false; x.cb(); }); };
        run();
        assert.equal(t.handlers.length, 0, 'not perceivable: held');
        assert.ok(t.timers.some(x => x.live && x.ms === NPCManager.DELAYED_MAPPING_RETRY_MS), 'checks again');
        window.askCue.perceivable = () => true;
        run();
        assert.equal(t.handlers.length, 1, 'fires once perceivable');
    } finally { t.restore(); }
    const p = setupMapping(mk({}));
    try {
        window.askCue = { perceivable: () => false };
        p.m._scheduleDelayedMapping('d', 'x_there', p.m._buildMappingConfig(mk({}), 0), {});
        p.timers.filter(x => x.live).forEach(x => x.cb());
        assert.equal(p.handlers.length, 1, 'no flag, no wait');
    } finally { p.restore(); }
});

test('a mapping with askCue fires the cue with the NPC when it runs', () => {
    const fired = [];
    window.askCue = { fire: (id) => fired.push(id), perceivable: () => true };
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('d', { id: 'd', npcType: 'person', displayName: 'Darren' });
    try {
        m._handleEventMapping('d', 'x_there', m._buildMappingConfig({ eventPattern: 'x_there', setGlobal: { kit_x_asked: true }, askCue: true }, 0), {});
        assert.deepEqual(fired, ['d']);
    } finally { delete window.askCue; }
});

test('a bark due while a minigame is open is held, not lost, and waits for the close', () => {
    const b = Object.create(NPCBarkSystem.prototype);
    b.container = {}; b.deferredBarkQueue = []; b.barkQueue = []; b.isDrainingDeferred = false;
    b._refreshPhoneUnread = () => {}; b._watchDialogHold = () => {}; b._processBarkQueue = () => { b.processed = true; };
    window.currentConversationMinigameType = 'person-chat';
    try {
        b.showBark({ npcId: 'd', text: 'Password is in. Fine to say yes?' });
        assert.equal(b.deferredBarkQueue.length, 1, 'held');
        assert.equal(b.barkQueue.length, 0);
    } finally { delete window.currentConversationMinigameType; }
});

test('every shell with a step-away reply timer: 45 s default window, and the ask mapping carries the cue and the perceivable gate', () => {
    const root = join(here, '../../scenarios');
    let n = 0;
    for (const name of readdirSync(root).filter(d => /^ca\d\d_/.test(d))) {
        let sc;
        try { sc = JSON.parse(readFileSync(join(root, name, 'scenario.json.erb'), 'utf8')); } catch (e) { continue; }
        const timers = (sc.timers || []).filter(t => /_t_tail$/.test(t.id || '') && Object.keys(t.setGlobal || {}).some(k => /_choice$/.test(k)));
        for (const t of timers) {
            n++;
            assert.ok(t.delayMs >= DEFAULT_REPLY_MS, `${name} ${t.id}: window ${t.delayMs}`);
            const maps = Object.values(sc.rooms || {}).flatMap(r => (r.npcs || []).flatMap(x => x.eventMappings || []));
            const askGlobal = /_asked$/.test(t.startOnGlobal) ? t.startOnGlobal : t.id.replace(/_t_tail$/, '_asked');
            // the divert-path mapping (the choice becoming 'asked' sets the asked global) is not an ask: no cue, no wait
            const ask = maps.filter(m => m.setGlobal && askGlobal in m.setGlobal && !/:\w+_choice$/.test(m.eventPattern));
            assert.ok(ask.length && ask.every(m => m.askCue === true && m.whenPerceivable === true && m.delayMs >= 1), `${name}: ask mapping has the cue`);
        }
    }
    // 17 shells (ca20 joined with the slip scene) (ca04 joined with the slip scene) (R1205: ca03 joined with the spare-desk ask): ca06 counts its tail from the question being put (tailFromChoice), so it is found by id.
    assert.equal(n, 17, `found ${n} step-away reply timers`);
});

test('the success overlay counts as a panel for bubbles (so a bark under it is handed on and held, not played unseen)', () => {
    const src = readFileSync(join(sys, 'npc-world-bubbles.js'), 'utf8');
    const m = /export function successOverlayUp[\s\S]*?\n}\n/.exec(src);
    assert.ok(m, 'helper exists');
    const fn = new Function(`${m[0].replace('export ', '')}; return successOverlayUp;`)();
    assert.equal(fn({ getElementById: () => null }), false);
    assert.equal(fn({ getElementById: () => ({ style: {} }) }), true);
    assert.equal(fn({ getElementById: () => ({ style: { display: 'none' } }) }), false);
    assert.match(src, /return !!\(m && !m\._ending\) \|\| successOverlayUp\(\);/, 'minigameOpenNow reads it');
});

// ---- fix round 1: the real condition re-check, the quiet-flag race, reload re-arm, scene-end cancel ----
// These run the real ca05 shell mappings through the real _scheduleDelayedMapping / _handleEventMapping
// (no stubbed handler), with a small dispatcher that both the manager and its setGlobal emits share.
const ca05 = JSON.parse(readFileSync(join(here, '../../scenarios/ca05_signin_pages/scenario.json.erb'), 'utf8'));
const darrenMaps = () => Object.values(ca05.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'kit_darren_price').eventMappings;
const ID = 'kit_darren_price';

function realRig(globals, { perceivable = () => true, inView = () => true } = {}) {
    const bus = new Map();
    const dispatcher = {
        on(n, f) { if (!bus.has(n)) bus.set(n, []); bus.get(n).push(f); },
        off(n, f) { bus.set(n, (bus.get(n) || []).filter(x => x !== f)); },
        emit(n, d) { [...(bus.get(n) || [])].forEach(f => f(d)); },
    };
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    window.eventDispatcher = dispatcher;
    window.gameState = { globalVariables: { ...globals } };
    const cues = [];
    window.askCue = { perceivable: () => perceivable(), inView: () => inView(), fire: (id, o) => cues.push({ id, ...o }) };
    const barks = [];
    const m = new NPCManager(dispatcher, { showBark: (o) => barks.push(o), answersInView: () => true });
    m.npcs.set(ID, { id: ID, npcType: 'person', displayName: 'Darren Price', storyPath: 'x' });
    // all of the colleague's mappings, the bark twins included (a recording bark system stands in for the real one)
    m._setupEventMappings(ID, darrenMaps());
    const g = window.gameState.globalVariables;
    const set = (k, v) => { const old = g[k]; g[k] = v; dispatcher.emit(`global_variable_changed:${k}`, { name: k, value: v, oldValue: old }); };
    // run every live timer once (a held ask re-arms itself with a new one)
    const run = () => { const due = timers.filter(x => x.live); due.forEach(x => { x.live = false; x.cb(); }); return due.length; };
    return { m, g, set, run, cues, barks, dispatcher, timers,
        restore() { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear;
            for (const k of ['eventDispatcher', 'gameState', 'askCue', 'MinigameFramework']) delete window[k]; } };
}
const live = { kit_key_caught: true, kit_ca05_out: true, kit_quiet: true, kit_ca05_prompt_choice: '', kit_ca05_done: false };

test('kit_quiet race: Look up, reopen the kiosk, close it (kit_quiet false) while the ask is held: the ask still fires and starts the reply clock', () => {
    let seen = false;
    const t = realRig(live, { perceivable: () => seen });
    try {
        t.set('kit_ca05_there', true);        // the ask is scheduled
        t.run();                              // delay up, not perceivable: held
        assert.equal(t.g.kit_ca05_asked, undefined, 'held');
        t.set('kit_quiet', false);            // the debrief was reopened and closed
        t.run();
        assert.equal(t.g.kit_ca05_asked, undefined, 'still held');
        seen = true;
        t.run();
        assert.equal(t.g.kit_ca05_asked, true, 'the real re-check kept the ask');
        assert.equal(t.cues.length, 1);
        assert.equal(t.cues[0].until, 'kit_ca05_prompt_choice');
        assert.equal(t.cues[0].ms, 300000, 'the marker lasts the 5 minute backstop: it goes on an answer or a walk-away');
        assert.equal(t.cues[0].awayGlobal, 'kit_ca05_away');
    } finally { t.restore(); }
});

test('an ask held while the colleague is answered directly, or the beat ends, is dropped by the real re-check', () => {
    for (const [k, v] of [['kit_ca05_prompt_choice', 'stop'], ['kit_ca05_prompt_choice', 'silent'], ['kit_ca05_done', true]]) {
        let seen = false;
        const t = realRig(live, { perceivable: () => seen });
        try {
            t.set('kit_ca05_there', true);
            t.run();
            t.set(k, v);
            seen = true;
            t.run();
            assert.equal(t.g.kit_ca05_asked, undefined, `${k}=${v}: no "is asking you something" after the answer`);
            assert.equal(t.cues.length, 0);
        } finally { t.restore(); }
    }
});

test('reload re-arm: the trigger is already true and nobody was asked, so game_loaded asks (and shows the cue)', () => {
    const t = realRig({ ...live, kit_ca05_there: true });
    try {
        t.dispatcher.emit('game_loaded', { restored: true });
        t.run(); t.run();
        assert.equal(t.g.kit_ca05_asked, true, 'asked after the reload');
        assert.equal(t.cues.length, 2, 'the ask cue, then its 30 s reminder (the second run)');
        assert.ok(!t.cues[0].quiet, 'a first ask after a reload still toasts');
        assert.ok(t.barks.length >= 1, 'the bark twin of the re-arm ran through the real path');
    } finally { t.restore(); }
});

test('reload re-arm: already asked and unanswered shows only the marker again; answered, done or not yet there asks nothing', () => {
    const cases = [
        [{ ...live, kit_ca05_there: true, kit_ca05_asked: true, kit_ca05_called: true }, 1, 'marker back'],
        [{ ...live, kit_ca05_there: true, kit_ca05_asked: true, kit_ca05_prompt_choice: 'silent' }, 0, 'answered'],
        [{ ...live, kit_ca05_there: true, kit_ca05_done: true }, 0, 'done'],
        [{ ...live, kit_ca05_there: false }, 0, 'not there yet (the timer resumes by itself)'],
        [{ kit_quiet: true, kit_ca05_prompt_choice: '' }, 0, 'no beat'],
    ];
    for (const [globals, cues, why] of cases) {
        const t = realRig(globals);
        try {
            const before = { ...t.g };
            t.dispatcher.emit('game_loaded', {});
            t.run(); t.run();
            assert.equal(t.cues.length, cues, why);
            if (cues) { assert.equal(t.g.kit_ca05_asked, before.kit_ca05_asked, `${why}: asked unchanged`); assert.equal(t.cues[0].quiet, true, `${why}: no second toast`); assert.equal(t.barks.length, 0, `${why}: no second ask bark`); }
            if (!cues) assert.equal(t.g.kit_ca05_asked, before.kit_ca05_asked, why);
        } finally { t.restore(); }
    }
});

test('scene end: removing the colleague cancels a held ask, so nothing fires later', () => {
    const t = realRig(live, { perceivable: () => false });
    try {
        t.set('kit_ca05_there', true);
        t.run();
        assert.ok(t.timers.some(x => x.live), 'a held ask is waiting');
        t.m._removeEventMappingListeners(ID);
        assert.equal(t.timers.filter(x => x.live).length, 0, 'cancelled with the NPC');
        window.askCue.perceivable = () => true;
        t.run();
        assert.equal(t.g.kit_ca05_asked, undefined);
        assert.equal(t.cues.length, 0);
    } finally { t.restore(); }
});

test('marker: 18x24 box, 2 px border, "!" bars inside the fill, drawn from rectangles in whole pixels', () => {
    assert.equal(MARKER.w, 18);
    assert.equal(MARKER.h, 24);
    assert.equal(MARKER.border, 2);
    const rects = [];
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() {}, fillStyle() { return g; },
        fillRect(...a) { rects.push(a); return g; } };
    const sprite = { x: 40, y: 60, depth: 0, displayHeight: 48, active: true, scene: { add: { graphics: () => g },
        events: { on() {}, off() {} }, time: { now: 0 } } };
    Object.assign(window, { npcManager: { getNPC: () => ({ displayName: 'D' }) }, npcBehaviorManager: { getBehavior: () => ({ sprite }) },
        showNotification() {}, gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {} } });
    const realSet = globalThis.setTimeout; globalThis.setTimeout = () => 0;
    try { new AskCue().fire('n'); } finally { globalThis.setTimeout = realSet; }
    assert.deepEqual(rects[0], [0, 0, 18, 24], 'border box');
    assert.deepEqual(rects[1], [2, 2, 14, 20], 'fill inside the 2 px border');
    assert.equal(rects.length, 2 + MARKER.bars.length);
    for (const [x, y, w, h] of MARKER.bars) {
        assert.ok(Number.isInteger(x + y + w + h) && x >= 2 && y >= 2 && x + w <= 16 && y + h <= 22, 'bar inside the fill');
    }
});

test('marker: lasts the given reply window, stays through an unanswered conversation, goes when the choice global is answered', () => {
    const handlers = new Map(); const bus = new Map(); const timeouts = [];
    const realSet = globalThis.setTimeout; globalThis.setTimeout = (cb, ms) => { const t = { cb, ms }; timeouts.push(t); return t; };
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() { g.dead = true; }, fillStyle() { return g; }, fillRect() { return g; } };
    const sprite = { x: 1, y: 2, depth: 0, displayHeight: 48, active: true, scene: { add: { graphics: () => g },
        events: { on: (n, f) => handlers.set(n, f), off: (n) => handlers.delete(n) }, time: { now: 0 } } };
    Object.assign(window, { npcManager: { getNPC: () => ({ displayName: 'D' }) }, npcBehaviorManager: { getBehavior: () => ({ sprite }) },
        showNotification() {}, gameState: { globalVariables: { c: '' } },
        eventDispatcher: { on: (n, f) => bus.set(n, f), off: (n) => bus.delete(n) } });
    try {
        const cue = new AskCue();
        cue.fire('n', { ms: 60000, until: 'c' });
        assert.equal(timeouts.at(-1).ms, 60000, 'the piece\'s own reply window, not 45 s');
        assert.equal(bus.has('conversation_closed:n'), false, 'a closed conversation does not clear it');
        bus.get('global_variable_changed:c')({ value: '' });
        assert.ok(cue.markers.has('n'), 'still unanswered');
        bus.get('global_variable_changed:c')({ value: 'silent' });
        assert.equal(cue.markers.size, 0);
        window.gameState.globalVariables.c = 'stop';
        cue.fire('n', { until: 'c' });
        assert.equal(cue.markers.size, 0, 'already answered: no marker');
    } finally { globalThis.setTimeout = realSet; for (const k of ['npcManager', 'npcBehaviorManager', 'showNotification', 'gameState', 'eventDispatcher']) delete window[k]; }
});

// Ask mappings of a shell that its kit piece lists in `noRearmKeys`: matched to the kit mapping by trigger, delay,
// the global it sets and every kit condition clause (bar kit_quiet, which the shell drops from asks).
const clauses = (c) => String(c || '').split('&&').map(x => x.trim()).filter(x => x && !/kit_quiet/.test(x));
const kitNoRearm = (() => {
    const dir = join(here, '../../planning_notes/phishing_and_social_engineering/awareness/office_kits');
    const out = [];
    for (const f of readdirSync(dir).filter(x => x.endsWith('.json') && x !== 'episodes.json')) {
        const kit = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        for (const piece of Object.values(kit.setPieces || {})) {
            const keys = new Set(piece.noRearmKeys || []);
            if (!keys.size) continue;
            for (const rec of Object.values(piece.staff || {})) for (const m of rec.eventMappings || []) if (keys.has(m._kitKey)) out.push(m);
        }
    }
    return out;
})();
function noRearmAsks(maps, askGlobal) {
    const out = new Set();
    maps.forEach((m, i) => {
        if (!(m.setGlobal && askGlobal in m.setGlobal) || m.eventPattern === 'game_loaded') return;
        for (const k of kitNoRearm) {
            if (k.eventPattern === m.eventPattern && k.delayMs === m.delayMs && askGlobal in (k.setGlobal || {}) && clauses(k.condition).every(c => clauses(m.condition).includes(c))) out.add(i);
        }
    });
    return out;
}
// shells whose set piece has `noBackstop`: an ask held until the colleague can be noticed must not be cut off by a clock from `out`
const NO_BACKSTOP = new Set(['ca07_voice_ceo']);
// shells whose set piece has `clockAfterClose` (ca16): the reply window starts when the chat is closed unanswered, done
// follows the choice by mapping, `_t_unvisited` answers (180 s after the ask) for a player who was asked and never went over,
// `_t_done_back` ends a beat that was never asked and `_t_done_lost` one whose answer lost its done
const CLOCK_AFTER_CLOSE = new Set(['ca16_insider_risk', 'ca16_insider_risk_defend']);
const kitId = (name) => `kit_${name.slice(0, 4)}`;
// the condition clauses of an ask that no sibling ask on the same trigger carries
const distinguishing = (m, sibs) => clauses(m.condition).filter(c => /^globalVars\./.test(c) && sibs.every(x => !clauses(x.condition).includes(c)));

test('every step-away shell: backstop from out, ask free of kit_quiet and gated on not done / not answered, re-arm appended last', () => {
    const root = join(here, '../../scenarios');
    let n = 0;
    for (const name of readdirSync(root).filter(d => /^ca\d\d_/.test(d))) {
        let sc;
        try { sc = JSON.parse(readFileSync(join(root, name, 'scenario.json.erb'), 'utf8')); } catch (e) { continue; }
        const ts = sc.timers || [];
        const tail = ts.find(t => /_t_tail$/.test(t.id || '') && Object.keys(t.setGlobal || {}).some(k => /_choice$/.test(k)));
        const askGlobal = tail && (/_asked$/.test(tail.startOnGlobal) ? tail.startOnGlobal : tail.id.replace(/_t_tail$/, '_asked')); // ca06 starts its tail from the choice key
        if (!tail) continue;
        n++;
        const clock = CLOCK_AFTER_CLOSE.has(name);
        // ca16 has no ask-based done timer (its other `_t_done` timers belong to the walk-up moments)
        const doneT = clock ? { setGlobal: { [`${kitId(name)}_done`]: true } } : ts.find(t => /_t_done$/.test(t.id));
        const outT = ts.find(t => t.id === (clock ? `${kitId(name)}_t_done_back` : `${doneT.id}_out`));
        if (NO_BACKSTOP.has(name)) { assert.equal(outT, undefined, `${name}: no backstop (the ask can be held past it); the beat ends from the ask`); continue; }
        assert.ok(outT, `${name}: _t_done_out exists`);
        assert.match(outT.startOnGlobal, /_out$/);
        assert.deepEqual(outT.setGlobal, doneT.setGlobal);
        assert.ok(outT.condition.includes(`globalVars.${askGlobal} !== true`), `${name}: the backstop never cuts an asked beat`);
        const askT = clock ? ts.find(t => t.id === `${kitId(name)}_t_unvisited`) : doneT;
        assert.ok(outT.delayMs >= askT.delayMs + 60000, `${name}: backstop is later than the ask-based timer`);
        if (clock) {
            assert.equal(askT.startOnGlobal, askGlobal, `${name}: nobody is answered for before being asked`);
            const key = Object.keys(tail.setGlobal)[0];
            const lost = ts.find(t => t.id === `${kitId(name)}_t_done_lost`);
            for (const v of ['', 'asked']) assert.ok(lost.condition.includes(`globalVars.${key} !== '${v}'`), `${name}: the lost-done backstop needs an answer`);
        }
        for (const npc of Object.values(sc.rooms).flatMap(r => r.npcs || [])) {
            const maps = npc.eventMappings || [];
            const asks = maps.filter(m => m.setGlobal && askGlobal in m.setGlobal && m.eventPattern !== 'game_loaded' && !/:\w+_choice$/.test(m.eventPattern));
            if (!asks.length) continue;
            const done = Object.keys(doneT.setGlobal)[0], choice = Object.keys(tail.setGlobal)[0];
            for (const a of asks) {
                assert.ok(!/kit_quiet/.test(a.condition), `${name}: ask does not wait on kit_quiet`);
                assert.ok(a.condition.includes(`!globalVars.${done}`) && a.condition.includes(`globalVars.${choice} === ''`), `${name}: ask is gated`);
            }
            const rearm = maps.filter(m => m.eventPattern === 'game_loaded');
            assert.ok(rearm.length >= 2, `${name}: re-arm mappings`);
            assert.ok(rearm.filter(m => m.askCue && m.askCueQuiet === true).length === 1 && rearm.every(m => !m.askCue || m.askCueQuiet === true || m.setGlobal), `${name}: only the marker-only copy is quiet`);
            // A game_loaded re-arm re-issues an ask that the reload lost, so it must sit after the ask mappings it
            // re-arms (otherwise it would fire before the ask was set up). Other mappings appended after the re-arm
            // (a follow-through bark, an objective complete/skip) are fine: new eventMappings stay appended last
            // because the server keys them by index, so we check order against the asks, not that re-arm is last.
            const askIdx = maps.map((m, i) => [m, i]).filter(([m]) => m.setGlobal && askGlobal in m.setGlobal && m.eventPattern !== 'game_loaded').map(([, i]) => i);
            // A piece's `noRearmKeys` (office_kit.py) lists ask mappings added later as a variant of an earlier ask (ca07's
            // trust-path ask, which waits for a longer bark): they are appended last so no index moves, and get no re-arm of
            // their own. The order has no runtime effect (a re-arm runs on game_loaded, an ask on its own trigger; the server
            // keys state by index, which appending preserves), so such an ask is left out of the position check and must
            // instead be covered on reload by an existing re-arm that does not read what sets the variant apart.
            const exempt = noRearmAsks(maps, askGlobal);
            const checked = askIdx.filter(i => !exempt.has(i));
            const lastAsk = Math.max(...checked);
            for (const i of exempt) {
                const rearmAsk = maps.filter(m => m.eventPattern === 'game_loaded' && m.setGlobal && askGlobal in m.setGlobal);
                const apart = distinguishing(maps[i], maps.filter((m, j) => j !== i && askIdx.includes(j) && m.eventPattern === maps[i].eventPattern));
                assert.ok(apart.length > 0 && rearmAsk.length >= 1, `${name}: the no-re-arm ask at ${i} has a sibling and an ask re-arm`);
                for (const r of rearmAsk) for (const c of apart) assert.ok(!r.condition.includes(c.replace(/ [=!]==.*$/, '')), `${name}: the re-arm covers the no-re-arm ask at ${i} (it does not read ${c})`);
            }
            maps.forEach((m, i) => { if (m.eventPattern === 'game_loaded') assert.ok(i > lastAsk, `${name}: a game_loaded re-arm at index ${i} must come after the ask mappings it re-arms (last ask at ${lastAsk})`); });
        }
    }
    assert.equal(n, 17, `checked ${n} shells`);
});

test('AskCue.fire quiet: the marker is drawn again but the toast is not shown twice (reload while asked)', () => {
    const toasts = []; const timeouts = [];
    const realSet = globalThis.setTimeout; globalThis.setTimeout = (cb, ms) => { const t = { cb, ms }; timeouts.push(t); return t; };
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() {}, fillStyle() { return g; }, fillRect() { return g; } };
    const sprite = { x: 1, y: 2, depth: 0, displayHeight: 48, active: true, scene: { add: { graphics: () => g },
        events: { on() {}, off() {} }, time: { now: 0 } } };
    Object.assign(window, { npcManager: { getNPC: () => ({ displayName: 'D' }) }, npcBehaviorManager: { getBehavior: () => ({ sprite }) },
        showNotification: (t) => toasts.push(t), gameState: { globalVariables: { c: '' } }, eventDispatcher: { on() {}, off() {} } });
    try {
        const cue = new AskCue();
        cue.fire('n', { ms: 45000, until: 'c', quiet: true });
        assert.equal(toasts.length, 0, 'no toast');
        assert.ok(cue.markers.has('n'), 'marker back');
        cue.fire('n', { ms: 45000, until: 'c' });
        assert.equal(toasts.length, 1, 'a normal ask still toasts');
    } finally { globalThis.setTimeout = realSet; for (const k of ['npcManager', 'npcBehaviorManager', 'showNotification', 'gameState', 'eventDispatcher']) delete window[k]; }
});

// The scenario timers of a real shell, run on a tiny clock: a timer starts when its startOnGlobal is true,
// fires delayMs later, and sets its globals if its condition holds then (scenario-timer-dispatcher.js).
function runTimers(sc, events, until) {
    const globals = {};
    for (const t of sc.timers || []) for (const k of Object.keys(t.setGlobal || {})) globals[k] = /_choice$/.test(k) ? '' : false;
    globals.kit_key_caught = true; // the clean run: a clean-only tail (ca03, A3) needs the key caught
    const timers = (sc.timers || []).filter(t => t.startOnGlobal);
    const started = new Map(); const log = [];
    const queue = events.map(([t, k, v]) => ({ t: t * 1000, k, v }));
    const holds = (c) => !c || new Function('globalVars', `return (${c});`)(globals);
    const setG = (t, k, v) => { globals[k] = v; log.push([t / 1000, k, v]);
        for (const tm of timers) if (tm.startOnGlobal === k && v && !started.has(tm.id)) { started.set(tm.id, t); queue.push({ t: t + tm.delayMs, timer: tm }); } };
    while (queue.length) {
        queue.sort((a, b) => a.t - b.t);
        const e = queue.shift();
        if (e.t > until * 1000) break;
        if (e.timer) { if (holds(e.timer.condition)) for (const [k, v] of Object.entries(e.timer.setGlobal || {})) setG(e.t, k, v); }
        else setG(e.t, e.k, e.v);
    }
    return { globals, log };
}

test('backstop: an ask held for 100+ s after `out` still gets its whole window and its follow-through; a beat never asked still reaches done', () => {
    const root = join(here, '../../scenarios');
    let n = 0;
    for (const name of readdirSync(root).filter(d => /^ca\d\d_/.test(d))) {
        let sc;
        try { sc = JSON.parse(readFileSync(join(root, name, 'scenario.json.erb'), 'utf8')); } catch (e) { continue; }
        const ts = sc.timers || [];
        const tail = ts.find(t => /_t_tail$/.test(t.id || '') && Object.keys(t.setGlobal || {}).some(k => /_choice$/.test(k)));
        const askGlobal = tail && (/_asked$/.test(tail.startOnGlobal) ? tail.startOnGlobal : tail.id.replace(/_t_tail$/, '_asked')); // ca06 starts its tail from the choice key
        if (!tail) continue;
        n++;
        const clock = CLOCK_AFTER_CLOSE.has(name);
        const doneT = clock ? ts.find(t => t.id === `${kitId(name)}_t_done_back`) : ts.find(t => /_t_done$/.test(t.id));
        const done = Object.keys(doneT.setGlobal)[0], choice = Object.keys(tail.setGlobal)[0], out = clock ? doneT.startOnGlobal : (ts.find(t => t.id === `${doneT.id}_out`) || tail.startOnGlobal === askGlobal && ts.find(t => t.id === `${tail.id.replace(/_t_tail$/, '_t_there')}`) || {}).startOnGlobal;
        // held: out at 0, the ask lands at 100 s (colleague off camera, player in a minigame)
        const startEvents = [[0, out, true], [100, askGlobal, true]];
        // ca16: the player hears the question and closes the chat at 100 s (the asked-and-ignored route is below)
        if (clock) startEvents.push([100, `${choice.replace(/_choice$/, '')}_heard`, true], [100, tail.startOnGlobal, true]);
        else if (tail.startOnGlobal !== askGlobal) startEvents.push([100, tail.startOnGlobal, 'asked']);
        const held = runTimers(sc, startEvents, 600);
        const at = (log, k, v) => (log.find(([, key, val]) => key === k && val === v) || [])[0];
        const silentAt = at(held.log, choice, tail.setGlobal[choice]), doneAt = at(held.log, done, true);
        assert.ok(silentAt !== undefined && silentAt >= 100 + tail.delayMs / 1000 - 0.001, `${name}: the full reply window ran (silent at ${silentAt})`);
        assert.ok(doneAt > silentAt, `${name}: done (${doneAt}) lands after silent (${silentAt}), so the follow-through can play`);
        // never asked: done still arrives, from the backstop
        const never = runTimers(sc, [[0, out, true]], 600);
        if (NO_BACKSTOP.has(name)) assert.equal(at(never.log, done, true), undefined, `${name}: no backstop, so a held ask is never cut off`);
        else assert.ok(at(never.log, done, true) > 0, `${name}: never asked still reaches done`);
        assert.equal(at(never.log, choice, tail.setGlobal[choice]), undefined, `${name}: never asked, so no answer is made for them`);
        if (clock) {
            const ignored = runTimers(sc, [[0, out, true], [179, askGlobal, true]], 600);
            assert.equal(at(ignored.log, choice, 'silent'), 359, `${name}: an ask landing just before 180 s still gets 180 s`);
            assert.ok(at(ignored.log, done, true) === undefined || at(ignored.log, done, true) > 359, `${name}: and is not ended first`);
        }
    }
    assert.equal(n, 17);
});

test('marker hangs just above the top of the asker\'s frame, not half a frame higher', () => {
    // 80 px frame, origin 0.5, centre y 185: the frame top is 145
    const sprite = { x: 400, y: 185, displayHeight: 80, originY: 0.5 };
    const p = markerPosition(sprite);
    assert.equal(p.y + MARKER.h, 145 - 2, 'bottom edge 2 px above the frame top');
    assert.equal(p.x, 400 - MARKER.w / 2, 'centred on the asker');
    assert.equal(markerPosition(sprite, 2).y, p.y + 2, 'the bob moves it by its own amount only');
    // origin at the feet (originY 1): the frame top is y - displayHeight
    assert.equal(markerPosition({ x: 0, y: 200, displayHeight: 80, originY: 1 }).y + MARKER.h, 120 - 2);
    // headInset moves it down onto a figure that sits lower in its frame (seated)
    assert.equal(markerPosition(sprite, 0, { headInset: 16 }).y, p.y + 16);
    // the live path measures the inset and passes it
    assert.match(rd('systems/ask-cue.js'), /markerPosition\(sprite, bob, \{ headInset:/);
});

test('headRowsFor counts the empty rows above the figure, once per frame, and falls back to 0', () => {
    let calls = 0;
    const alpha = (x, y) => { calls++; return (y >= 16 && x === 40) ? 255 : 0; };
    const sprite = { texture: { key: 'npc_a' }, frame: { name: 'sit_south_frame_000', width: 80, height: 80 } };
    assert.equal(headRowsFor(sprite, alpha), 16);
    const first = calls;
    assert.equal(headRowsFor(sprite, alpha), 16, 'cached');
    assert.equal(calls, first, 'no second scan');
    assert.equal(headRowsFor({ texture: { key: 'npc_b' }, frame: { name: 'f', width: 4, height: 4 } }, () => 0), 0, 'empty frame keeps the frame top');
    assert.equal(headRowsFor(sprite, null), 0, 'no texture manager: frame top');
});

// ---- Option B (ca05 persona B2): a second ask cue at two thirds of the reply window ----
const r0 = (a) => a[0] || {};
const reminderOf = (maps, askGlobal) => maps.filter(m => m.askCue && !m.setGlobal && m.eventPattern === `global_variable_changed:${askGlobal}`);

test('reminder: the ask sets asked, a second cue (no line, no global) follows 30 s later while the choice is still unanswered', () => {
    const t = realRig(live, { perceivable: () => true });
    try {
        t.set('kit_ca05_there', true);
        t.run();                                    // the ask fires (delay up, perceivable)
        assert.equal(t.g.kit_ca05_asked, true);
        assert.equal(t.cues.length, 1, 'the first cue');
        const rem = t.timers.filter(x => x.live && x.ms === 30000);
        assert.equal(rem.length, 1, 'one 30 s reminder is waiting');
        const barksBefore = t.barks.length, keysBefore = JSON.stringify(t.g);
        t.run();                                    // 30 s later
        assert.equal(t.cues.length, 2, 'the second cue');
        assert.equal(t.cues[1].until, 'kit_ca05_prompt_choice');
        assert.equal(t.cues[1].ms, 270000, 'the marker lasts to the end of the 5 minute backstop');
        assert.ok(!t.cues[1].quiet, 'it toasts again');
        assert.equal(t.barks.length, barksBefore, 'no spoken line');
        assert.equal(JSON.stringify(t.g), keysBefore, 'writes no global');
    } finally { t.restore(); }
});

test('reminder: not when the choice was answered or lapsed, not once the beat is done, and not twice', () => {
    for (const [k, v] of [['kit_ca05_prompt_choice', 'silent'], ['kit_ca05_prompt_choice', 'stop'], ['kit_ca05_prompt_choice', 'asked'], ['kit_ca05_done', true]]) {
        const t = realRig(live, { perceivable: () => true });
        try {
            t.set('kit_ca05_there', true); t.run();
            assert.equal(t.cues.length, 1);
            t.set(k, v);
            t.run();
            assert.equal(t.cues.length, 1, `${k}=${v}: no second cue`);
        } finally { t.restore(); }
    }
    const t = realRig(live, { perceivable: () => true });
    try {
        t.set('kit_ca05_there', true); t.run(); t.run(); t.run(); t.run();
        assert.equal(t.cues.length, 2, 'once only');
    } finally { t.restore(); }
});

test('reminder: shows over an open popup (the case it is for); silent lapses on a walk-away or the 5 minute backstop and the done backstop follows', () => {
    const t = realRig(live, { perceivable: () => true });
    try {
        t.set('kit_ca05_there', true); t.run();
        window.MinigameFramework = { currentMinigame: { npcId: 'someone_else' } };
        t.run();
        assert.equal(t.cues.length, 2, 'fired with a popup open');
    } finally { t.restore(); }
    const tl = Object.fromEntries(ca05.timers.map(x => [x.id, x]));
    assert.equal(tl.kit_ca05_t_tail.delayMs, 300000);
    assert.equal(tl.kit_ca05_t_away.startOnGlobal, 'kit_ca05_away');
    assert.equal(tl.kit_ca05_t_away.setGlobal.kit_ca05_prompt_choice, 'silent');
    assert.ok(tl.kit_ca05_t_done.delayMs > tl.kit_ca05_t_tail.delayMs, 'done never ends the beat before the backstop');
    assert.equal(tl.kit_ca05_t_tail.setGlobal.kit_ca05_prompt_choice, 'silent');
    assert.equal(tl.kit_ca05_t_done_out.delayMs, tl.kit_ca05_t_done.delayMs + 60000);
});

test('reminder: every step-away shell has exactly one per ask, appended last, 2/3 of the reply window, no speech', () => {
    const root = join(here, '../../scenarios');
    let n = 0;
    for (const name of readdirSync(root).filter(d => /^ca\d\d_/.test(d))) {
        let sc;
        try { sc = JSON.parse(readFileSync(join(root, name, 'scenario.json.erb'), 'utf8')); } catch (e) { continue; }
        for (const t of (sc.timers || []).filter(x => /_t_tail$/.test(x.id) && Object.keys(x.setGlobal || {}).some(k => /_choice$/.test(k)))) {
            const choice = Object.keys(t.setGlobal).find(k => /_choice$/.test(k));
            const asked = t.id.replace(/_t_tail$/, '_asked');
            const npc = Object.values(sc.rooms).flatMap(r => r.npcs || []).find(x => (x.eventMappings || []).some(m => m.setGlobal && asked in m.setGlobal && m.askCue));
            // A3a slip scenes: the slip request twins (gated on kit_key_caught !== true) are late mappings after the reminder
            // ca16's two give-up barks on 'silent' are lastKeys mappings, added after the shell shipped
            const maps = npc.eventMappings.filter(m => !(/^ca16_/.test(name) && m.bark && /^value === 'silent'/.test(m.condition || '')) && !(/kit_key_caught !== true/.test(m.condition || '') && (m.targetKnot || m.patrolOverride || m.bark)) && !(m.setGlobal && Object.values(m.setGlobal).includes('silent') && /(_talked === true|_choice === 'asked')/.test(m.condition || '')) && !(m.setGlobal && /_heard === true/.test(m.condition || '') && /_done$/.test(m.eventPattern || '')));
            const rem = reminderOf(maps, asked);
            if (/ca06_/.test(name)) {
                // ca06 counts its reply window from the question being put, but the beat still closes at _t_done after the ask
                const done = sc.timers.find(x => /_t_done$/.test(x.id) && x.startOnGlobal === asked);
                assert.equal(rem.length, 1, `${name}: one reminder, keyed on the done timer`);
                const r = rem[0];
                assert.equal(maps.filter((m) => !(String(m.condition || '').includes('kit_key_caught !== true') && (m.patrolOverride || m.targetKnot))).slice(-1)[0], r, `${name}: appended last`);
                assert.equal(r.delayMs, Math.floor(done.delayMs * 2 / 3));
                assert.equal(r.askCueMs, done.delayMs - r.delayMs);
                assert.equal(r.askCueUntil, choice);
                assert.equal(r.whenInView, true);
                assert.match(r.condition, new RegExp(`globalVars\\.${choice} === ''`));
                assert.match(r.condition, /!globalVars\.kit_ca06_done/);
                assert.match(r.condition, /kit_ca06_debriefed !== true/);
                n++;
                continue;
            }
            n++;
            assert.equal(r0(rem).whenInView, true, `${name}: needs the colleague in view`);
            assert.equal(r0(rem).fireDuringMinigame, true, `${name}: shows over a popup`);
            assert.ok(!r0(rem).whenPerceivable, `${name}: whenPerceivable would block it behind the popup`);
            assert.equal(rem.length, 1, `${name}: one reminder`);
            const r = rem[0];
            // ca16's close-and-reload mappings were added after the shell shipped, so they follow the reminder (no index moves)
            const late = (m) => CLOCK_AFTER_CLOSE.has(name) && maps.indexOf(m) > maps.indexOf(r)
                && /^(game_loaded$|conversation_closed:)/.test(m.eventPattern) && m.setGlobal
                && !(m.bark || m.message || m.targetKnot || m.askCue || m.patrolOverride);
            assert.equal(maps.filter((m) => !late(m) && !(String(m.condition || '').includes('kit_key_caught !== true') && (m.patrolOverride || m.targetKnot))).slice(-1)[0], r, `${name}: appended last (the A3a slip walk may follow)`);
            assert.equal(r.delayMs, /^ca05_/.test(name) ? 30000 : Math.floor(t.delayMs * 2 / 3), `${name}: 2/3 of the window (ca05 holds its ask 5 minutes: 30 s)`);
            assert.equal(r.askCueMs, t.delayMs - r.delayMs);
            assert.equal(r.onceOnly, true);
            assert.equal(r.askCueUntil, choice);
            assert.ok(!r.bark && !r.message && !r.targetKnot && !r.setGlobal, `${name}: no spoken line`);
            assert.match(r.condition, new RegExp(`globalVars\\.${choice} === ''`), `${name}: only while unanswered`);
        }
    }
    assert.equal(n, 17, `found ${n}`);
});

test('reminder wiring: every reply timer\'s choice variable is the one its shell\'s reminder waits on and tests (a renamed choice would silently disable the cue)', () => {
    const root = join(here, '../../scenarios');
    let checked = 0;
    for (const name of readdirSync(root).filter(d => /^ca\d\d_/.test(d))) {
        let sc;
        try { sc = JSON.parse(readFileSync(join(root, name, 'scenario.json.erb'), 'utf8')); } catch (e) { continue; }
        const timers = sc.timers || [];
        const maps = Object.values(sc.rooms).flatMap(r => r.npcs || []).flatMap(x => x.eventMappings || []);
        // an ask global is one a step-away ask cue sets; a reply timer starts on it (or, ca06, on the choice itself) and
        // lapses a variable to a no-answer value, guarded on that same variable
        const askGlobals = new Set(maps.filter(m => m.askCue && m.setGlobal).flatMap(m => Object.keys(m.setGlobal)));
        const lapses = (t) => Object.keys(t.setGlobal || {}).some(k => new RegExp(`globalVars\\.${k} ===`).test(t.condition || '') && (askGlobals.has(t.startOnGlobal) || t.startOnGlobal === k));
        const replies = timers.filter(lapses);
        if (!replies.length) continue;
        const reminders = maps.filter(m => m.askCue && !m.setGlobal && !m.askCueQuiet && m.fireDuringMinigame);
        assert.ok(reminders.length, `${name}: has a reply timer but no reminder`);
        for (const t of replies) {
            const choice = Object.keys(t.setGlobal).find(k => new RegExp(`globalVars\\.${k} ===`).test(t.condition));
            const mine = reminders.filter(r => r.askCueUntil === choice);
            assert.ok(mine.length, `${name}: ${t.id} sets ${choice} but no reminder has askCueUntil ${choice} (reminders: ${reminders.map(r => r.askCueUntil)})`);
            for (const r of mine) {
                assert.match(r.condition, new RegExp(`globalVars\\.${choice} === ''`), `${name}: reminder condition tests ${choice}`);
                const asked = (r.eventPattern.split(':')[1] || '');
                assert.match(r.condition, new RegExp(`globalVars\\.${asked} === true`), `${name}: reminder condition tests its own ask global`);
                assert.ok(timers.some(x => x.startOnGlobal === asked), `${name}: a timer starts on ${asked}`);
            }
            checked++;
        }
        for (const r of reminders) assert.ok(replies.some(t => r.askCueUntil in (t.setGlobal || {})), `${name}: reminder until ${r.askCueUntil} matches no reply timer`);
    }
    assert.ok(checked >= 14, `checked ${checked}`);
});

test('reminder: needs the colleague in view or in the room, but not a closed panel; it waits rather than toasts elsewhere', () => {
    let inView = true;
    const t = realRig(live, { perceivable: () => true, inView: () => inView });
    try {
        t.set('kit_ca05_there', true); t.run();
        assert.equal(t.cues.length, 1);
        window.MinigameFramework = { currentMinigame: { npcId: 'someone_else' } };
        inView = false;                              // the player walked into another room, a popup is open
        t.run(); t.run();
        assert.equal(t.cues.length, 1, 'no toast while the colleague is out of view');
        assert.equal(t.g.kit_ca05_prompt_choice, '', 'still unanswered');
        inView = true;                               // back in the room, popup still open
        t.run();
        assert.equal(t.cues.length, 2, 'fires over the popup once the colleague is in view');
    } finally { t.restore(); }
    const u = realRig(live, { perceivable: () => true, inView: () => false });
    try {
        u.set('kit_ca05_there', true); u.run();
        u.run();
        u.set('kit_ca05_prompt_choice', 'silent');   // the reply window lapsed while the player was away
        u.run(); u.run();
        assert.equal(u.cues.length, 1, 'a lapsed reminder never fires later');
    } finally { u.restore(); }
});

test('askInView: ignores an open minigame, still needs a sprite on camera or in the player room', () => {
    assert.equal(askInView(null), true);
    assert.equal(askInView({ hasSprite: true, minigameOpen: true, onCamera: true }), true);
    assert.equal(askInView({ hasSprite: true, minigameOpen: true, npcRoom: 'a', playerRoom: 'a', onCamera: false }), true);
    assert.equal(askInView({ hasSprite: true, minigameOpen: true, npcRoom: 'a', playerRoom: 'b', onCamera: false }), false);
    assert.equal(askInView({ hasSprite: false, onCamera: true }), false);
    assert.equal(askPerceivable({ hasSprite: true, minigameOpen: true, onCamera: true }), false, 'perceivable still does not');
});

test('away watch (pure): near resets it; away only counts after AWAY_MS without a break', () => {
    let st = { since: null };
    st = awayStep(st, false, 1000); assert.deepEqual(st, { since: 1000, away: false });
    st = awayStep(st, false, 1000 + AWAY_MS - 1); assert.equal(st.away, false, 'a moment short');
    st = awayStep(st, true, 1000 + AWAY_MS - 1); assert.deepEqual(st, { since: null, away: false }, 'back near: reset');
    st = awayStep(st, false, 9000); st = awayStep(st, false, 9000 + AWAY_MS); assert.equal(st.away, true);
});

test('playerNear: another room or beyond the range is away; no positions never counts as away', () => {
    const npc = { x: 100, y: 100 };
    assert.equal(playerNear({ x: 140, y: 100 }, npc, { npcRoom: 'a', playerRoom: 'a' }), true);
    assert.equal(playerNear({ x: 100 + AWAY_RANGE_PX + 1, y: 100 }, npc, { npcRoom: 'a', playerRoom: 'a' }), false, 'too far');
    assert.equal(playerNear({ x: 100, y: 100 }, npc, { npcRoom: 'a', playerRoom: 'b' }), false, 'left the room');
    assert.equal(playerNear({ x: 100, y: 100 }, npc, {}), true, 'rooms unknown: distance decides');
    assert.equal(playerNear(undefined, npc, { npcRoom: 'a', playerRoom: 'a' }), true);
    assert.equal(playerNear({}, npc, {}), true);
});

test('fire with awayGlobal: the marker stays while the player lingers, then goes and sets the global once they walk off', () => {
    const handlers = new Map(); const sets = [];
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() { g.dead = true; }, fillStyle() { return g; }, fillRect() { return g; } };
    const scene = { add: { graphics: () => g }, events: { on: (n, f) => handlers.set(n, f), off: (n) => handlers.delete(n) }, time: { now: 0 } };
    const sprite = { x: 100, y: 200, depth: 5, displayHeight: 48, active: true, scene };
    Object.assign(window, { gameState: { globalVariables: {} }, player: { x: 120, y: 200 }, npcManager: { getNPC: () => ({ displayName: 'Darren Price' }) },
        npcBehaviorManager: { getBehavior: () => ({ sprite }) }, showNotification: () => {},
        npcWorldBubbles: { viewFacts: () => ({ npcRoom: 'office', playerRoom: window.currentRoom }) },
        setGlobalVariable: (n, v) => sets.push([n, v]), eventDispatcher: { on() {}, off() {} } });
    window.currentRoom = 'office';
    const cue = new AskCue();
    try {
        cue.fire('kit_darren_price', { ms: 300000, until: 'kit_x_choice', awayGlobal: 'kit_x_away' });
        for (let t = 0; t <= 120000; t += 500) { scene.time.now = t; handlers.get('postupdate')?.(); }
        assert.equal(cue.markers.size, 1, 'two minutes beside him: the bubble stays');
        assert.deepEqual(sets, []);
        window.currentRoom = 'corridor';            // walks out of the room
        scene.time.now = 130000; handlers.get('postupdate')();
        scene.time.now = 130000 + AWAY_MS - 500; handlers.get('postupdate')();
        assert.equal(cue.markers.size, 1, 'not yet: a few seconds');
        scene.time.now = 130000 + AWAY_MS; handlers.get('postupdate')();
        assert.equal(cue.markers.size, 0); assert.equal(g.dead, true);
        assert.deepEqual(sets, [['kit_x_away', true]]);
    } finally { for (const k of ['gameState', 'player', 'npcManager', 'npcBehaviorManager', 'showNotification', 'npcWorldBubbles', 'setGlobalVariable', 'eventDispatcher', 'currentRoom']) delete window[k]; }
});

test('awayPx narrows the range: 150 px away counts as away at 140, not at the default', () => {
    assert.equal(playerNear({ x: 250, y: 100 }, { x: 100, y: 100 }, { range: 140 }), false);
    assert.equal(playerNear({ x: 230, y: 100 }, { x: 100, y: 100 }, { range: 140 }), true);
    assert.equal(playerNear({ x: 250, y: 100 }, { x: 100, y: 100 }), true, 'default 256');
});

test('awayPaused: a minigame, chat or popup open pauses the watch', () => {
    assert.equal(awayPaused({ minigameOpen: true }), true);
    assert.equal(awayPaused({ minigameOpen: false }), false);
    assert.equal(awayPaused(null), false);
});

test('fire with awayPx and a minigame: the far player is away after AWAY_MS, but not while a minigame is open', () => {
    const handlers = new Map(); const sets = []; let open = false;
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() {}, fillStyle() { return g; }, fillRect() { return g; } };
    const scene = { add: { graphics: () => g }, events: { on: (n, f) => handlers.set(n, f), off: (n) => handlers.delete(n) }, time: { now: 0 } };
    const sprite = { x: 100, y: 200, depth: 5, displayHeight: 48, active: true, scene };
    Object.assign(window, { gameState: { globalVariables: {} }, player: { x: 260, y: 200 }, npcManager: { getNPC: () => ({}) },
        npcBehaviorManager: { getBehavior: () => ({ sprite }) }, showNotification: () => {},
        npcWorldBubbles: { viewFacts: () => ({ npcRoom: 'r', playerRoom: 'r', minigameOpen: open }) },
        setGlobalVariable: (n, v) => sets.push([n, v]), eventDispatcher: { on() {}, off() {} } });
    try {
        new AskCue().fire('d', { ms: 300000, awayGlobal: 'a', awayPx: 140 });
        open = true;
        for (let t = 0; t <= 60000; t += 500) { scene.time.now = t; handlers.get('postupdate')?.(); }
        assert.deepEqual(sets, [], 'a minigame open for a minute: never away');
        open = false;
        scene.time.now = 61000; handlers.get('postupdate')();
        scene.time.now = 61000 + AWAY_MS - 500; handlers.get('postupdate')();
        assert.deepEqual(sets, [], 'the dwell restarts when the minigame closes');
        scene.time.now = 61000 + AWAY_MS; handlers.get('postupdate')();
        assert.deepEqual(sets, [['a', true]]);
    } finally { for (const k of ['gameState', 'player', 'npcManager', 'npcBehaviorManager', 'showNotification', 'npcWorldBubbles', 'setGlobalVariable', 'eventDispatcher']) delete window[k]; }
});

test('fire without awayGlobal never watches the player', () => {
    const handlers = new Map(); const sets = [];
    const g = { setDepth() { return g; }, setPosition() { return g; }, setVisible() { return g; }, destroy() {}, fillStyle() { return g; }, fillRect() { return g; } };
    const scene = { add: { graphics: () => g }, events: { on: (n, f) => handlers.set(n, f), off: () => {} }, time: { now: 0 } };
    const sprite = { x: 0, y: 0, depth: 1, displayHeight: 48, active: true, scene };
    Object.assign(window, { gameState: { globalVariables: {} }, player: { x: 5000, y: 5000 }, npcManager: { getNPC: () => ({}) }, npcBehaviorManager: { getBehavior: () => ({ sprite }) },
        showNotification: () => {}, setGlobalVariable: (n, v) => sets.push([n, v]), eventDispatcher: { on() {}, off() {} } });
    try {
        new AskCue().fire('d', { ms: 45000 });
        scene.time.now = 600000; handlers.get('postupdate')();
        assert.deepEqual(sets, []);
    } finally { for (const k of ['gameState', 'player', 'npcManager', 'npcBehaviorManager', 'showNotification', 'setGlobalVariable', 'eventDispatcher']) delete window[k]; }
});

test('a mapping config carries the away options through to askCue.fire', () => {
    const fired = [];
    window.askCue = { fire: (id, o) => fired.push(o), perceivable: () => true };
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('d', { id: 'd', npcType: 'person', displayName: 'Darren' });
    try {
        m._handleEventMapping('d', 'x_there', m._buildMappingConfig({ eventPattern: 'x_there', setGlobal: { kit_x_asked: true }, askCue: true, askCueUntil: 'kit_x_choice', askCueAwayGlobal: 'kit_x_away', askCueAwayMs: 6000, askCueAwayPx: 140 }, 0), {});
        assert.equal(fired[0].awayGlobal, 'kit_x_away'); assert.equal(fired[0].awayMs, 6000); assert.equal(fired[0].awayPx, 140); assert.equal(fired[0].until, 'kit_x_choice');
        fired.length = 0;
        m._handleEventMapping('d', 'x_other', m._buildMappingConfig({ eventPattern: 'x_other', setGlobal: { kit_x_asked: true }, askCue: true }, 0), {});
        assert.equal(fired[0].awayGlobal, undefined, 'no option, no watch'); assert.equal(fired[0].awayPx, undefined, 'no range: the default 256');
    } finally { delete window.askCue; }
});
