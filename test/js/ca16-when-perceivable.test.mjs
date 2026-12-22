// ca16 Samira's W1 mapping through the real NPCManager delayed-mapping path (PLAN.md section 8): the whole
// mapping (walk, bark and flag) waits behind whenPerceivable, and re-checks ca16_w1_live when it runs.
// Same copy list and rig as ask-cue.test.mjs.
// Copy list: ask-cue.js (no imports), npc-manager.js (npc-los, phone-chat-speaker), npc-barks.js (imports stubbed).
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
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
const { askPerceivable, askToastText, AskCue, DEFAULT_REPLY_MS, MARKER, markerPosition, headRowsFor } = await import(pathToFileURL(join(dir, 'ask-cue.mjs')).href);
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);


const ca16 = JSON.parse(readFileSync(join(here, '../../scenarios/ca16_insider_risk/scenario.json.erb'), 'utf8'));
const samiraMaps = () => Object.values(ca16.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'samira_nawaz').eventMappings;
const ID = 'samira_nawaz';
function realRig(globals, { perceivable = () => true } = {}) {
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
    window.askCue = { perceivable: () => perceivable(), inView: () => true, fire: (id, o) => cues.push({ id, ...o }) };
    const barks = [];
    const m = new NPCManager(dispatcher, { showBark: (o) => barks.push(o), answersInView: () => true });
    m.npcs.set(ID, { id: ID, npcType: 'person', displayName: 'Samira Nawaz', storyPath: 'x' });
    // all of the colleague's mappings, the bark twins included (a recording bark system stands in for the real one)
    m._setupEventMappings(ID, samiraMaps());
    const g = window.gameState.globalVariables;
    const set = (k, v) => { const old = g[k]; g[k] = v; dispatcher.emit(`global_variable_changed:${k}`, { name: k, value: v, oldValue: old }); };
    // run every live timer once (a held ask re-arms itself with a new one)
    const run = () => { const due = timers.filter(x => x.live); due.forEach(x => { x.live = false; x.cb(); }); return due.length; };
    return { m, g, set, run, cues, barks, dispatcher, timers,
        restore() { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear;
            for (const k of ['eventDispatcher', 'gameState', 'askCue', 'MinigameFramework']) delete window[k]; } };
}

const W1 = { ca16_w1_on: true, ca16_w1_live: true, ca16_saw_samira_call: false };
const enter = (t) => t.dispatcher.emit('room_entered:open_plan', { roomId: 'open_plan' });

test('Samira W1 mapping: carries delayMs with whenPerceivable', () => {
    const m = samiraMaps().find(x => x.eventPattern === 'room_entered:open_plan');
    assert.ok(m.delayMs > 0 && m.whenPerceivable === true);
    assert.equal(m.bark, 'Sorry, I need to take this.');
});

test('not perceivable through the delay and beyond: no flag, no bark, no walk', () => {
    const t = realRig(W1, { perceivable: () => false });
    try {
        enter(t);
        assert.ok(t.timers.some(x => x.live), 'the mapping is held on a timer');
        for (let i = 0; i < 5; i++) t.run();
        assert.equal(t.g.ca16_saw_samira_call, false);
        assert.equal(t.barks.length, 0);
    } finally { t.restore(); }
});

test('W1 ends while she is unseen, then she becomes perceivable: still nothing', () => {
    let seen = false;
    const t = realRig(W1, { perceivable: () => seen });
    try {
        enter(t); t.run();
        t.set('ca16_w1_live', false);
        seen = true;
        for (let i = 0; i < 3; i++) t.run();
        assert.equal(t.g.ca16_saw_samira_call, false, 'condition re-checked when it runs');
        assert.equal(t.barks.length, 0);
    } finally { t.restore(); }
});

test('perceivable after a retry: the flag and the bark land together', () => {
    let seen = false;
    const t = realRig(W1, { perceivable: () => seen });
    try {
        enter(t); t.run();
        assert.equal(t.g.ca16_saw_samira_call, false, 'held');
        assert.equal(t.barks.length, 0, 'bark held with it');
        seen = true;
        t.run();
        assert.equal(t.g.ca16_saw_samira_call, true);
        assert.equal(t.barks.length, 1);
    } finally { t.restore(); }
});
