// A task's onComplete.addGlobal adds to what the global holds now (a token top-up), and announces it.
// Run with: node test/js/add-global.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { shimAim } from './helpers/aim-shim.mjs';

const read = (src) => readFileSync(new URL(`../../public/break_escape/js/${src}`, import.meta.url), 'utf8');
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { addEventListener() {}, querySelector: () => null };
console.log = () => {};
const { ObjectivesManager } = await import('data:text/javascript;base64,' + Buffer.from(shimAim(read('systems/objectives-manager.js'))).toString('base64'));

function complete(globals, onComplete) {
    const events = [];
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = { emit: (name, data) => events.push([name, data.value, data.oldValue]) };
    ObjectivesManager.prototype.processTaskCompletion.call({}, { taskId: 't', onComplete });
    return { g: window.gameState.globalVariables, events };
}

test('addGlobal adds to the amount left, including a negative one', () => {
    const { g, events } = complete({ tokens: 120 }, { addGlobal: { tokens: 12000 } });
    assert.equal(g.tokens, 12120);
    assert.deepEqual(events, [['global_variable_changed:tokens', 12120, 120]]);
    assert.equal(complete({ tokens: 500 }, { addGlobal: { tokens: -200 } }).g.tokens, 300);
});

test('it sits beside setGlobal, and ignores an amount that is no number', () => {
    const { g } = complete({ tokens: 10, done: false }, { setGlobal: { done: true }, addGlobal: { tokens: '5' } });
    assert.deepEqual(g, { tokens: 10, done: true });
});
