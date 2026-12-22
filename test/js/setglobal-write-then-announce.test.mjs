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

    test(`${writer}: a handler that changes a later key keeps its write`, () => {
        const set = { aa: true, bbbb: 'written' };
        const rows = [on('aa', undefined, { bbbb: 'handler' })];
        const { g, events } = setup({ aa: false, bbbb: '' },
            writer === 'mapping' ? [{ eventPattern: 'go', setGlobal: set }, ...rows] : rows);
        run(set);
        assert.equal(g.bbbb, 'handler');
        // The handler's own event comes first; the writer's later event still carries what it wrote
        assert.deepEqual(events.filter(e => e.name === 'bbbb').map(e => [e.value, e.oldValue]).sort(),
            [['handler', 'written'], ['written', '']]);
    });
}
