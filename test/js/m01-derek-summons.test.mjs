// m01 lift 2 slice D (C2): Derek texts the player once HaX has the report and his walk-on is over, in
// either order, and is not a phone contact before that text arrives, however the phone is opened.
// Real NPCManager, the scenario's own contact and phone, the real contact list and phone constructor.
// Run with: node test/js/m01-derek-summons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const mission = join(root, 'scenarios/m01_first_contact');
const ERB = readFileSync(join(mission, 'scenario.json.erb'), 'utf8');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const NPCManager = (await imp('systems/npc-manager.js')).default;

// ---- the scenario's own data ------------------------------------------------------------
// scenario_data is a Postgres jsonb column, which sorts an object's keys by length, then bytes.
function asServed(v) {
    if (Array.isArray(v)) return v.map(asServed);
    if (!v || typeof v !== 'object') return v;
    const keys = Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    return Object.fromEntries(keys.map((k) => [k, asServed(v[k])]));
}
// The JSON object opening on the line before `marker` (no ERB or comments inside these two).
function object(marker) {
    const at = ERB.indexOf(marker);
    assert.ok(at >= 0, `not found: ${marker}`);
    const start = ERB.lastIndexOf('{', at);
    for (let end = ERB.indexOf('}', at); end > 0; end = ERB.indexOf('}', end + 1)) {
        try { return asServed(JSON.parse(ERB.slice(start, end + 1))); } catch { /* not the closing brace yet */ }
    }
    throw new Error(`unclosed object: ${marker}`);
}
const CONTACT = object('"_comment": "Lift 2 C2: Derek\'s mobile');
const PHONE = (() => {
    const at = ERB.indexOf('"startItemsInInventory"');
    return object(ERB.slice(ERB.indexOf('"type": "phone"', at), ERB.indexOf('"type": "phone"', at) + 15));
})();
const LINE = "I know what you opened. Come and talk to me.";
const HAX = { id: 'agent_0x99', displayName: 'Agent HaX', npcType: 'phone', phoneId: 'player_phone' };

// ---- the phone: the real constructor's contact filter and the real list -----------------
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const strip = (rel) => readFileSync(join(js, rel), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiStubs = `
const noop = () => {};
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
`;
const { default: PhoneChatUI } = await import(dataUrl(uiStubs + strip('minigames/phone-chat/phone-chat-ui.js')))
    .then((m) => ({ default: m.PhoneChatUI || m.default }));
const mgStubs = `
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } }
class InkEngine {}
`;
const { PhoneChatMinigame, deviceContactIds } = await import(dataUrl(mgStubs + strip('minigames/phone-chat/phone-chat-minigame.js')));

// Every way m01 opens the phone: the params each caller passes.
const OPENINGS = {
    'inventory item (tray)': { phoneId: 'player_phone', npcIds: PHONE.npcIds },
    'tapping a text toast': { phoneId: 'player_phone', npcId: 'agent_0x99' },
    'incoming or returned call': { phoneId: 'player_phone', npcId: 'agent_0x99', ringerCall: { id: 'c1' } },
    'reopen on the list (after notes, profile or a call)': { phoneId: 'player_phone' },
};
function listed(m, params) {
    const phone = new PhoneChatMinigame(document.body, { ...params });
    const ui = Object.create(PhoneChatUI.prototype);
    ui.npcManager = m;
    ui.allowedNpcIds = phone.allowedNpcIds;
    return ui.listContacts(phone.phoneId, true).map((n) => n.id);
}

function world(globals) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.inventory = { items: [{ scenarioData: PHONE }] };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.askCue = null;
    const listeners = new Map();
    const disp = {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data)); }
    };
    window.eventDispatcher = disp;
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    sys.showBark = () => {};
    return { m, disp };
}
const gv = () => window.gameState.globalVariables;
const register = (m) => { m.registerNPC('agent_0x99', { ...HAX }); m.registerNPC(CONTACT.id, structuredClone(CONTACT)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Run the clock past every pending delay, then the delivery check.
function deliver(m) { m.gameStartTime -= 60000; m._checkTimedMessages(); }
const texts = (m) => m.getConversationHistory(CONTACT.id).map((r) => r.text);
const pending = (m) => m.timedMessages.filter((t) => !t.delivered).length;

// ---- the two events ---------------------------------------------------------------------
function report(w) { gv().operation_shatter_reported = true; w.disp.emit('conversation_closed:agent_0x99', { npcId: 'agent_0x99' }); }
function walkOn(w) {
    gv().m01_derek_walk_done = true;
    w.disp.emit('global_variable_changed:m01_derek_walk_done', { name: 'm01_derek_walk_done', value: true, oldValue: false });
}
const ORDERS = { 'report then walk-on': [report, walkOn], 'walk-on then report': [walkOn, report] };
const EXCLUDING = ['derek_confronted', 'derek_fight_triggered', 'm01_derek_ko', 'player_aborted_attack',
    'player_launched_attack', 'm01_player_in_break_room', 'm01_derek_talk_started', 'm01_derek_summoned'];

for (const [order, steps] of Object.entries(ORDERS)) {
    test(`${order}: exactly one text, even when HaX's thread is closed again`, async () => {
        const w = world({});
        register(w.m);
        for (const step of steps) { step(w); await sleep(20); }
        report(w);
        await sleep(20);
        assert.equal(pending(w.m), 1);
        deliver(w.m);
        assert.deepEqual(texts(w.m), [LINE]);
        assert.equal(gv().m01_derek_summoned, true);
    });
    for (const name of EXCLUDING) {
        test(`${order}: no text with ${name} true`, async () => {
            const w = world({ [name]: true });
            register(w.m);
            for (const step of steps) { step(w); await sleep(20); }
            deliver(w.m);
            assert.deepEqual(texts(w.m), []);
        });
    }
    test(`${order}: a talk started while the text is on its way drops it`, async () => {
        const w = world({});
        register(w.m);
        for (const step of steps) { step(w); await sleep(20); }
        gv().m01_derek_talk_started = true;
        deliver(w.m);
        assert.deepEqual(texts(w.m), []);
    });
}

test('the walk-on alone sends nothing', async () => {
    const w = world({});
    register(w.m);
    walkOn(w);
    await sleep(20);
    assert.equal(pending(w.m), 0);
});

// ---- the contact ------------------------------------------------------------------------
function assertAbsent(m, when) {
    for (const [how, params] of Object.entries(OPENINGS)) {
        assert.deepEqual(listed(m, params), ['agent_0x99'], `${when}, ${how}`);
    }
    assert.equal(m.getTotalUnreadCount('player_phone', PHONE.npcIds), 0, when);
}
function assertPresentOnce(m, when) {
    for (const [how, params] of Object.entries(OPENINGS)) {
        assert.deepEqual(listed(m, params), ['agent_0x99', CONTACT.id], `${when}, ${how}`);
    }
    assert.deepEqual(texts(m), [LINE], when);
    assert.equal(m.getTotalUnreadCount('player_phone', PHONE.npcIds), 1, when);
}
// A fresh page: what the server saved is restored before the contact registers, as game.js does.
function reload(w, registerAll = register) {
    const saved = JSON.parse(JSON.stringify({
        globals: gv(), phone: w.m.exportPhoneState(), timed: w.m.exportTimedMessages()
    }));
    const next = world(saved.globals);
    next.m.restorePhoneState(saved.phone);
    next.m.restoreTimedMessages(saved.timed);
    registerAll(next.m);
    return next;
}

test('contact: absent before the text, listed after it, and the phone data leaves it out of npcIds', async () => {
    assert.ok(!PHONE.npcIds.includes(CONTACT.id));
    const w = world({});
    register(w.m);
    assertAbsent(w.m, 'at the start');
    walkOn(w);
    report(w);
    await sleep(20);
    assertAbsent(w.m, 'text on its way');
    deliver(w.m);
    assertPresentOnce(w.m, 'text arrived');
});

test('contact: absent after a reload before the text', () => {
    const w = world({});
    register(w.m);
    assertAbsent(reload(w).m, 'reloaded');
});

test('contact: a reload with the text on its way still delivers it, once', async () => {
    const w = world({});
    register(w.m);
    walkOn(w);
    report(w);
    await sleep(20);
    const after = reload(w);
    assertAbsent(after.m, 'reloaded, not yet delivered');
    deliver(after.m);
    assertPresentOnce(after.m, 'delivered after the reload');
});

test('contact: listed once, with one text, after a reload following it', async () => {
    const w = world({});
    register(w.m);
    walkOn(w);
    report(w);
    await sleep(20);
    deliver(w.m);
    const after = reload(w);
    report(after);
    await sleep(20);
    deliver(after.m);
    assertPresentOnce(after.m, 'reloaded after delivery');
});

// HaX's own game_loaded rows, from the scenario: one of them ends a walk a reload cut short.
const HAX_LOAD_ROWS = (() => {
    const from = ERB.indexOf('"id": "agent_0x99"');
    const to = ERB.indexOf('"id": "closing_debrief_person"');
    const rows = [];
    const marker = '"eventPattern": "game_loaded"';
    for (let at = ERB.indexOf(marker, from); at >= 0 && at < to; at = ERB.indexOf(marker, at + 1)) {
        const start = ERB.lastIndexOf('{', at);
        for (let end = ERB.indexOf('}', at); end > 0 && end < to; end = ERB.indexOf('}', end + 1)) {
            try { rows.push(asServed(JSON.parse(ERB.slice(start, end + 1)))); break; } catch { /* not yet closed */ }
        }
    }
    return rows;
})();
const registerWithLoadRows = (m) => {
    m.registerNPC('agent_0x99', { ...HAX, eventMappings: structuredClone(HAX_LOAD_ROWS) });
    m.registerNPC(CONTACT.id, structuredClone(CONTACT));
};

test('a reload mid-walk with the file reported ends the walk and Derek texts exactly once', async () => {
    assert.equal(HAX_LOAD_ROWS.filter((r) => r.setGlobal?.m01_derek_walk_done === true).length, 1);
    const w = world({ m01_derek_walk_seen: true, m01_derek_walk_done: false });
    registerWithLoadRows(w.m);
    report(w);
    await sleep(20);
    assert.equal(pending(w.m), 0, 'nothing while the walk is on');

    const after = reload(w, registerWithLoadRows);
    after.disp.emit('game_loaded', {});
    await sleep(50);
    assert.equal(gv().m01_derek_walk_done, true);
    assert.equal(pending(after.m), 1);
    deliver(after.m);
    assert.deepEqual(texts(after.m), [LINE]);

    const again = reload(after, registerWithLoadRows);
    again.disp.emit('game_loaded', {});
    report(again);
    await sleep(50);
    deliver(again.m);
    assert.deepEqual(texts(again.m), [LINE]);
});

// ---- save contacts to notes -------------------------------------------------------------
function savedToNotes(m, extra = {}) {
    const phone = new PhoneChatMinigame(document.body, { ...OPENINGS['inventory item (tray)'], ...extra });
    phone.ui = Object.create(PhoneChatUI.prototype);
    Object.assign(phone.ui, { npcManager: m, allowedNpcIds: phone.allowedNpcIds });
    let note = null;
    window.startNotesMinigame = (item) => { note = item.scenarioData.text; };
    phone.saveContactListToNotepad();
    return note;
}

test('save contacts to notes: Derek is left out with no thread and saved with one', async () => {
    const w = world({});
    register(w.m);
    const before = savedToNotes(w.m);
    assert.ok(before.includes(HAX.displayName));
    assert.ok(!before.includes(CONTACT.displayName));
    walkOn(w);
    report(w);
    await sleep(20);
    deliver(w.m);
    const after = savedToNotes(w.m);
    assert.ok(after.includes(HAX.displayName));
    assert.ok(after.includes(CONTACT.displayName));
});

test('save contacts to notes: no device date or "Phone: Your Phone"; the story clock when there is one', async () => {
    const { GameClock } = await import(pathToFileURL(join(js, 'systems/game-clock.js')).href);
    const w = world({});
    register(w.m);
    const had = window.gameClock;
    try {
        window.gameClock = new GameClock({ config: null });
        const plain = savedToNotes(w.m);
        assert.ok(!/Date:|Phone:|Saved /.test(plain), 'no stamp without a story clock');
        assert.ok(!/\d{1,2}\/\d{1,2}\/\d{4}/.test(plain), 'no device date');
        assert.ok(!/Phone:|From /.test(savedToNotes(w.m, { title: 'Your Phone' })), "the player's own phone is not named");
        assert.match(savedToNotes(w.m, { title: "Derek's Phone" }), /\nFrom Derek's Phone$/);
        window.gameClock = new GameClock({ config: { start: 'Tue 04:10' } });
        assert.match(savedToNotes(w.m), /\nSaved Tue 04:1\d$/, 'story clock stamp');
        // A saved conversation ends the same way.
        const phone = new PhoneChatMinigame(document.body, { ...OPENINGS['inventory item (tray)'], title: 'Your Phone' });
        phone.npcManager = w.m;
        phone.currentNPCId = HAX.id;
        phone.history = { loadHistory: () => [{ type: 'npc', text: 'Come in.' }] };
        let chat = null;
        window.startNotesMinigame = (item) => { chat = item.scenarioData.text; };
        globalThis.displayPhoneLine = (type, text) => ({ type, text }); // an import the harness strips
        try { phone.saveConversationToNotepad(); } finally { delete globalThis.displayPhoneLine; }
        assert.match(chat, /Come in\.\n\n=+\nSaved Tue 04:1\d$/, 'conversation stamp');
    } finally {
        window.gameClock = had;
    }
});

// ---- the carried phone's contact list ---------------------------------------------------
const carried = (phoneId, npcIds) => ({ scenarioData: { type: 'phone', phoneId, npcIds } });

test('deviceContactIds: no carried phone with this phoneId gives null', () => {
    for (const items of [undefined, [], [carried('other_phone', ['a'])], [{ scenarioData: { type: 'note', phoneId: 'p', npcIds: ['a'] } }]]) {
        assert.equal(deviceContactIds(items, 'p'), null);
    }
});

test('deviceContactIds: empty or missing npcIds gives null', () => {
    assert.equal(deviceContactIds([carried('p', [])], 'p'), null);
    assert.equal(deviceContactIds([carried('p')], 'p'), null);
});

test('deviceContactIds: two carried phones with one phoneId give the union', () => {
    assert.deepEqual(deviceContactIds([carried('p', ['a', 'b']), carried('p', ['b', 'c'])], 'p'), ['a', 'b', 'c']);
});

// ---- the confrontation ------------------------------------------------------------------
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
function opening(vars) {
    const s = new Story(readFileSync(join(mission, 'ink/m01_derek_confrontation.json'), 'utf8').replace(/^\uFEFF/, ''));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('start');
    const lines = [];
    const tags = [];
    while (s.canContinue) { lines.push(s.Continue().trim()); tags.push(...s.currentTags); }
    return { text: lines.filter(Boolean).join('\n'), tags };
}
const TALK = 'set_global:m01_derek_talk_started:true';

test('confrontation: summoned, he says so and drops the "watching you" line', () => {
    const o = opening({ entropy_reveal_read: true, m01_derek_summoned: true, m01_derek_walk_heard: true });
    assert.match(o.text, /^You came\. Good\./);
    assert.doesNotMatch(o.text, /watching you/);
    assert.match(o.text, /found Operation Shatter/);
    assert.ok(o.tags.includes(TALK));
});

test('confrontation: not summoned, the old openers stand', () => {
    assert.match(opening({ entropy_reveal_read: true }).text, /^Still auditing\? You've been busy\.\nI've been watching you/);
    assert.match(opening({ entropy_reveal_read: true, m01_derek_walk_heard: true }).text, /^I said I'd want to know/);
});

test('confrontation: the brush-off without the archive does not count as the talk', () => {
    assert.ok(!opening({ entropy_reveal_read: false }).tags.includes(TALK));
});
