// A timer's setGlobal reaches the open chat's story (through stateSync.writeGlobal with openChat), so a step-away beat
// that lapses while its chat is open leaves the choice on screen reading the new value (R1209 F2 live proof).
// Run with: node test/js/timer-set-global-open-chat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const writes = [];
globalThis.window = { gameState: { globalVariables: { c: '' } }, eventDispatcher: { on() {}, off() {}, emit() {} },
    stateSync: { writeGlobal: (n, v, o) => writes.push([n, v, o]) } };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
const quiet = (fn) => { const s = console.log; console.log = () => {}; try { return fn(); } finally { console.log = s; } };

test('_executeSetGlobal writes the value to gameState and the open chat story', () => {
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [] }));
    quiet(() => d._executeSetGlobal({ c: 'silent' }));
    assert.equal(window.gameState.globalVariables.c, 'silent');
    assert.deepEqual(writes, [['c', 'silent', { openChat: true }]]);
});

test('npc-manager mapping setGlobal also calls the writer with openChat', () => {
    const s = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
    assert.match(s, /Event setGlobal: \$\{varName\} = \$\{value\}`\);[\s\S]*?if \(!fromOpenChat\) window\.stateSync\?\.writeGlobal\?\.\(varName, value, \{ openChat: true \}\)/);
    // R1 m2: an event raised by the open chat's own ink is not written back into that chat
    assert.match(s, /fromOpenChat = !!eventData\?\.source && eventData\.source === /);
});
