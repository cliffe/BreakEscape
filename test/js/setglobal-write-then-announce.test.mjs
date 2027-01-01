// A live game keeps no key order inside one setGlobal (games.scenario_data is jsonb, which re-sorts
// object keys), so every writer (event mapping, task onComplete, timer) writes all its keys before it
// announces any. A row listening on one key must read the others, whichever order they arrive in.
// Run with: node test/js/setglobal-write-then-announce.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'setglobal-order-'));
const read = (src) => readFileSync(join(js, src), 'utf8');
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(read(src)));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

const host = (extra = {}) => Object.assign({ addEventListener() {}, removeEventListener() {} }, extra);
globalThis.window = host({ gameState: { globalVariables: {} } });
globalThis.document = host({ querySelector: () => null, visibilityState: 'visible' });
console.log = console.warn = console.debug = () => {};

const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { ObjectivesManager } = await import(dataUrl(shimAim(read('systems/objectives-manager.js'))));
const applyUrl = dataUrl('export function applyActions() { return []; }');
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`)));

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

// A fresh game: the given globals, one phone NPC holding the rows, and a log of every change event
function setup(globals, rows) {
    const events = [];
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = makeDispatcher();
    for (const name of ['aa', 'bbbb', 'cc']) {
        window.eventDispatcher.on(`global_variable_changed:${name}`, d => events.push({ name, value: d.value, oldValue: d.oldValue }));
    }
    const npcs = new NPCManager(window.eventDispatcher);
    npcs.registerNPC('rows', { displayName: 'Rows', npcType: 'phone', eventMappings: rows });
    return { g: window.gameState.globalVariables, events };
}
const on = (key, condition, setGlobal) => ({ eventPattern: `global_variable_changed:${key}`, condition, setGlobal });
// Each row listens on one key and reads the other
const crossRows = [
    on('aa', 'globalVars.bbbb === true', { aa_saw_bbbb: true }),
    on('bbbb', 'globalVars.aa === true', { bbbb_saw_aa: true })
];
const bothOrders = [{ aa: true, bbbb: true }, { bbbb: true, aa: true }];

const writers = {
    mapping: (set) => window.eventDispatcher.emit('go'),
    task: (set) => ObjectivesManager.prototype.processTaskCompletion.call({}, { onComplete: { setGlobal: set } }),
    timer: (set) => new ScenarioTimerDispatcher({ timers: [] })._executeSetGlobal(set)
};

for (const [writer, run] of Object.entries(writers)) {
    for (const set of bothOrders) {
        test(`${writer}: keys ${Object.keys(set).join(', ')}: both cross-reading rows fire, oldValue is per key`, () => {
            const rows = writer === 'mapping' ? [{ eventPattern: 'go', setGlobal: set }, ...crossRows] : crossRows;
            const { g, events } = setup({ aa: false, bbbb: 0 }, rows);
            run(set);
            assert.equal(g.aa_saw_bbbb, true);
            assert.equal(g.bbbb_saw_aa, true);
            assert.deepEqual(events.map(e => [e.name, e.value, e.oldValue]).sort(), [['aa', true, false], ['bbbb', true, 0]]);
        });
    }

    test(`${writer}: an unchanged key is announced as before`, () => {
        const set = { aa: true, bbbb: true };
        const { events } = setup({ aa: true, bbbb: false }, writer === 'mapping' ? [{ eventPattern: 'go', setGlobal: set }] : []);
        run(set);
        const aa = events.filter(e => e.name === 'aa');
        // A mapping and a timer announce every key; a task only the keys that changed
        assert.deepEqual(aa, writer === 'task' ? [] : [{ name: 'aa', value: true, oldValue: true }]);
        assert.equal(events.filter(e => e.name === 'bbbb').length, 1);
    });

    test(`${writer}: a key a handler has changed is announced once, with the handler's value`, () => {
        const set = { aa: true, bbbb: 'written' };
        const rows = [
            on('aa', undefined, { bbbb: 'handler' }),
            on('bbbb', "value === 'written'", { dropped_row_ran: true })
        ];
        const { g, events } = setup({ aa: false, bbbb: '' },
            writer === 'mapping' ? [{ eventPattern: 'go', setGlobal: set }, ...rows] : rows);
        run(set);
        assert.equal(g.bbbb, 'handler');
        assert.equal(g.dropped_row_ran, undefined);
        assert.deepEqual(events.filter(e => e.name === 'bbbb').map(e => [e.value, e.oldValue]), [['handler', 'written']]);
    });
}

// ---------------------------------------------------------------- the other writers

// As a live game hands the map over: jsonb orders object keys by length, then bytes
const jsonb = (map) => Object.fromEntries(Object.entries(map)
    .sort(([a], [b]) => a.length - b.length || Buffer.compare(Buffer.from(a), Buffer.from(b))));

// A stand-in for anything a module imports and the writer under test does not use
const anything = () => new Proxy(function () {}, {
    get: (t, p) => (p === 'prototype' ? t.prototype : p === 'then' || typeof p === 'symbol' ? undefined : anything()),
    apply: () => anything()
});
globalThis.__anything = anything;

// Import a source file on its own: the modules in `real` are loaded, every other import is a stand-in
function load(src, { real = {}, append = '' } = {}) {
    const body = read(src).replace(/^import\s+([^;'"]*?)\s+from\s+['"]([^'"]+)['"];?/gm, (all, names, from) => {
        const spec = from.split('/').pop();
        if (real[spec]) return `import ${names} from '${real[spec]}';`;
        const out = [];
        const braces = names.match(/\{([^}]*)\}/);
        for (const n of braces ? braces[1].split(',').map(s => s.trim()).filter(Boolean) : []) {
            out.push(`const ${n.split(/\s+as\s+/).pop()} = globalThis.__anything();`);
        }
        const rest = names.replace(/\{[^}]*\}/, '').replace(/,/g, '').trim();
        if (rest) out.push(`const ${rest.replace('* as ', '')} = globalThis.__anything();`);
        return out.join(' ');
    });
    return import(dataUrl(body + append));
}

const writerUrl = dataUrl(read('systems/global-writer.js'));
const { writeGlobal } = await import(writerUrl);

// The map both kinds of test write: `aa` is announced first and `bbbb` second on the old code
const pair = () => jsonb({ bbbb: true, aa: true });

// A fresh game in which each listener records what the other key held when it was told
function watch() {
    const seen = [];
    window.gameState = { globalVariables: { aa: false, bbbb: false } };
    window.eventDispatcher = makeDispatcher();
    window.stateSync = { writeGlobal };
    window.npcManager = undefined;
    window.npcConversationStateManager = undefined;
    const g = window.gameState.globalVariables;
    for (const name of ['aa', 'bbbb']) {
        window.eventDispatcher.on(`global_variable_changed:${name}`, () => seen.push([name, g.aa, g.bbbb]));
    }
    return seen;
}
const bothWritten = [['aa', true, true], ['bbbb', true, true]];

test('the jsonb helper re-sorts an .erb-order map', () => {
    assert.deepEqual(Object.keys(jsonb({ bbbb: 1, cc: 1, aa: 1 })), ['aa', 'cc', 'bbbb']);
});

const other = {
    'note read on open': async () => {
        const { fireNoteReadOnOpen } = await load('utils/note-read-on-open.js');
        return () => fireNoteReadOnOpen({ pendingRead: { setVariable: pair() } }, window);
    },
    'onPickup.setVariable (inventory)': async () => {
        const { applyPickupAction } = await load('systems/inventory.js');
        return () => applyPickupAction({ scenarioData: { onPickup: { setVariable: pair() } } });
    },
    'BLE onPairSetGlobal': async () => {
        const m = await load('minigames/ble-scanner/ble-scanner-minigame.js');
        return () => m.applyBlePairEffects({ onPairSetGlobal: pair() });
    },
    'log filter tab onView': async () => {
        const { LogFilterMinigame: M } = await load('minigames/log-filter/log-filter-minigame.js');
        return () => M.prototype._onAdditionalTabVisited.call({
            _tabsVisited: new Set(), _dom: { tabBar: { querySelector: () => null } },
            _setGlobalAndNotify: M.prototype._setGlobalAndNotify,
            _fireTriggerActions() {}, _checkCompletion() {}
        }, { id: 't', onView: { setVariable: pair() } });
    },
    'backup recovery variantSetsGlobal': async () => {
        const { BackupRecoveryMinigame: M } = await load('minigames/backup-recovery/backup-recovery-minigame.js');
        return () => M.prototype.applyVariantGlobals.call(
            { setGlobalAndNotify: M.prototype.setGlobalAndNotify, isSourceAvailable: () => true },
            { id: 's', variantIndex: 0, variantSetsGlobal: pair() });
    },
    'Wi-Fi portal answer': async () => {
        const { wifiPanel } = await load('systems/wifi-panel.js', { real: { 'global-writer.js': writerUrl } });
        return () => wifiPanel.answerPortal({ submitGlobals: pair() }, true);
    },
    'pretext grants.setGlobal': async () => {
        const { applyGrants } = await load('minigames/person-chat/person-chat-pretext.js', { real: { 'global-writer.js': writerUrl } });
        return () => applyGrants({ setGlobal: pair() }, {});
    },
    'server writes (state sync)': async () => {
        const { StateSync } = await load('state-sync.js');
        return () => StateSync.prototype.applyServerWrites.call(
            { confirmed: {}, _held: {}, writeGlobal }, { serverGlobals: pair() });
    },
    'help desk answer globals': async () => {
        const m = await load('systems/helpdesk-client.js');
        m.configure({ request: async () => ({ granted: true, globals: pair() }), onGranted() {} });
        return () => m.send({ username: 'u' });
    },
    'wearable server globals': async () => {
        const m = await load('systems/wearables.js', { append: '\nexport { writeGlobals as __writeGlobals };' });
        return () => m.__writeGlobals(pair(), { write: (k, v, o) => writeGlobal(k, v, { openChat: false, ...o }) });
    },
    'intro deferred globals (phone chat)': async () => {
        const { default: Chat } = await load('minigames/phone-chat/phone-chat-conversation.js');
        return () => Chat.applyDeferredGlobals({ id: 'n', deferredGlobals: pair() });
    },
    'ringer setGlobalOnStart': async () => {
        const stub = dataUrl('export function createPhoneRinger({ adapter }) { globalThis.__ringerAdapter = adapter; return globalThis.__anything(); }');
        const m = await load('minigames/phone-chat/phone-ringer-dom.js', { real: { 'phone-ringer.js': stub } });
        // The window, with a stand-in for whatever else the install reaches for
        m.installPhoneRinger(new Proxy(window, { get: (t, p) => (p in t ? t[p] : anything()) }));
        const adapter = globalThis.__ringerAdapter;
        return () => adapter.setGlobal(pair());
    },
    'onRead.setVariable (world object)': async () => {
        // These gates come before the read, and a stand-in would answer yes to each
        const no = (names) => dataUrl(names.map(n => `export const ${n} = () => false;`).join(''));
        const { handleObjectInteraction } = await load('systems/interactions.js', { real: {
            'consumables.js': no(['shouldConsumeOnInteract', 'useConsumable']),
            'conditional-text.js': dataUrl('export const resolveObjectField = (data, field, fallback) => data?.[field] ?? fallback;'),
            'flag-lock.js': no(['isRemoteFlagLock', 'remoteFlagLockMessage']),
            'minigame-registry.js': no(['hasMinigameStarter', 'startRegisteredMinigame']),
            'inventory-menu.js': no(['hasTriggerOnInteract', 'isDroppableInventoryItem', 'dropInventoryItem', 'inventoryMenuFor'])
        } });
        // Carried in the inventory, so there is no range check
        return () => {
            const sprite = { name: 'n', objectId: 'n', scenarioData: { type: 'text_file', text: 't', onRead: { setVariable: pair() } } };
            window.inventory = { items: [sprite] };
            window.gameAlert = () => {};
            window.MinigameFramework = anything(); // the text file opens and the read ends there
            handleObjectInteraction(sprite);
            window.inventory = window.MinigameFramework = undefined;
        };
    },
    'onRead.setVariable (container item)': async () => {
        const { ContainerMinigame: M } = await load('minigames/container/container-minigame.js', { real: { 'read-action.js': dataUrl(read('utils/read-action.js')),
            'container-read.js': dataUrl(read('utils/container-read.js').split("'./read-action.js'").join(`'${dataUrl(read('utils/read-action.js'))}'`)) } });
        return () => M.prototype.handleInteractiveItem.call(anything(), { type: 'sign', onRead: { setVariable: pair() } });
    }
};

for (const [writer, make] of Object.entries(other)) {
    test(`${writer}: every key is written before any is announced`, async () => {
        watch();
        const run = await make();
        const seen = watch();
        await run();
        assert.deepEqual(seen, bothWritten);
    });
}

// Picks are strings, so what each listener saw is compared by name
test('shared desk pickGlobals: every key is written before any is announced', async () => {
    const { SharedDeskWeekMinigame: M } = await load('minigames/shared-desk/shared-desk-week-minigame.js', { real: { 'global-writer.js': writerUrl } });
    const seen = watch();
    M.prototype.writePickGlobals.call({
        params: { pickGlobals: jsonb({ bbbb: 'bbbb', aa: 'aa' }) },
        week: { runs: [{ strip: { aa: 'x', bbbb: 'y' } }] }
    });
    assert.deepEqual(seen, [['aa', 'x', 'y'], ['bbbb', 'x', 'y']]);
});

test('sheet marker callerGlobals: every key is written before any is announced', async () => {
    const { SheetMarkerMinigame: M } = await load('minigames/sheet-marker/sheet-marker-minigame.js',
        { real: { 'global-writer.js': writerUrl } });
    const seen = watch();
    M.prototype.writeCallerGlobals.call({
        params: { callerGlobals: jsonb({ bbbb: 'bbbb', aa: 'aa' }), write: (k, v, o) => writeGlobal(k, v, { openChat: false, ...o }) },
        config: { sheet: { rows: [{ aa: 'x', bbbb: 'y' }] } },
        state: { log: [{ outcome: 'landed', row: 0 }] }
    });
    assert.deepEqual(seen, [['aa', 'x', 'y'], ['bbbb', 'x', 'y']]);
});

test('social intel target_ready: every key is written before any is announced', async () => {
    const { evaluateReadiness } = await load('systems/social-intel.js', { real: { 'global-writer.js': writerUrl } });
    const seen = [];
    watch();
    const g = window.gameState.globalVariables;
    g.done = true;
    for (const name of ['target_ready_aa', 'target_ready_bbbb', 'osint_done']) {
        window.eventDispatcher.on(`global_variable_changed:${name}`,
            () => seen.push([name, g.target_ready_aa, g.target_ready_bbbb, g.osint_done]));
    }
    const slots = [{ needsGlobal: ['done'] }];
    evaluateReadiness(jsonb({ bbbb: slots, aa: slots }), g);
    assert.deepEqual(seen, ['target_ready_aa', 'target_ready_bbbb', 'osint_done'].map(n => [n, true, true, true]));
});

// A real timer: cancelOnGlobal reads the event's value, so the dropped event must not reach it
test('a timer cancelOnGlobal does not fire on a value a listener has already replaced', () => {
    setup({ aa: false, bbbb: false }, [on('aa', undefined, { bbbb: false })]);
    const timers = new ScenarioTimerDispatcher({ timers: [{ id: 't', delay: 60000, cancelOnGlobal: 'bbbb' }] });
    const cancelled = [];
    timers._cancelTimer = (t) => cancelled.push(t.id);
    ObjectivesManager.prototype.processTaskCompletion.call({}, { onComplete: { setGlobal: jsonb({ bbbb: true, aa: true }) } });
    assert.equal(window.gameState.globalVariables.bbbb, false);
    assert.deepEqual(cancelled, []);
});
