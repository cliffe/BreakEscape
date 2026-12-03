// The test bridge's getState().globals: objects come through as data, not "[object Object]" (L7 live run 2, finding 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || { gameState: { globalVariables: {} } };
const { globalsState } = await import('../../public/break_escape/js/systems/test-bridge/state.js');

test('globalsState: primitives pass through, objects and arrays are copied as data', () => {
    const g = {
        n: 3, s: 'x', b: false, nul: null,
        ded_hint: { hinted: true },
        'ded_mark:ded_l_oduya': { mark: 'clear', because: [] },
        list: [1, 2]
    };
    const out = globalsState(g);
    assert.deepEqual(out, { n: 3, s: 'x', b: false, nul: null, ded_hint: { hinted: true }, 'ded_mark:ded_l_oduya': { mark: 'clear', because: [] }, list: [1, 2] });
    assert.notEqual(out.ded_hint, g.ded_hint, 'a copy, so a reader cannot change the live global');
    assert.ok(!Object.values(out).includes('[object Object]'));
});

test('globalsState: a cycle, a function or undefined cannot break the boundary', () => {
    const cyc = {}; cyc.self = cyc;
    const out = globalsState({ cyc, fn: () => 1, u: undefined });
    assert.equal(typeof out.cyc, 'string');
    assert.equal(typeof out.fn, 'string');
    assert.equal(out.u, 'undefined');
});

test('globalsState reads window.gameState by default', () => {
    window.gameState = { globalVariables: { ded_hint: { hinted: true } } };
    assert.deepEqual(globalsState().ded_hint, { hinted: true });
});
