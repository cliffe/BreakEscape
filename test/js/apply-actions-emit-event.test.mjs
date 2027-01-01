// emit_event (systems/apply-actions.js): fires the raw event with { source }. A body search the player tapped
// (deduction-runtime doSettle) runs its effects with options.searchTapped, and only then does the event carry
// searchTapped: true, so a mapping can speak at the tap and not on a leave, a reload or another accusation.
// Without the option the event is exactly as before.
// Run with: node test/js/apply-actions-emit-event.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const emitted = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    lockRef: (item) => item?.opens_lock,
    eventDispatcher: { on() {}, off() {}, emit: (n, d) => emitted.push([n, d]) }
};
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));

const act = { type: 'emit_event', event_name: 'lodge_settle_beaten:ded_l_x' };

test('no option: the event carries { source } and nothing else, as before', () => {
    emitted.length = 0;
    applyActions([act], { source: 'deduction_server' });
    assert.deepEqual(emitted, [['lodge_settle_beaten:ded_l_x', { source: 'deduction_server' }]]);
    emitted.length = 0;
    applyActions([act]);
    assert.deepEqual(emitted, [['lodge_settle_beaten:ded_l_x', { source: 'scenario' }]]);
});

test('other options (a fight verdict\'s deferLeave, auto) add nothing to the event', () => {
    emitted.length = 0;
    applyActions([act], { source: 'deduction_server', deferLeave: () => true, auto: true, searchTapped: 'yes' });
    assert.deepEqual(emitted, [['lodge_settle_beaten:ded_l_x', { source: 'deduction_server' }]]);
});

test('searchTapped: true marks the event', () => {
    emitted.length = 0;
    applyActions([act], { source: 'deduction_server', searchTapped: true });
    assert.deepEqual(emitted, [['lodge_settle_beaten:ded_l_x', { source: 'deduction_server', searchTapped: true }]]);
});

test('callOut is the payload of a call_out event only; source still wins; a non-object is ignored', () => {
    emitted.length = 0;
    applyActions([{ type: 'emit_event', event_name: 'call_out:ana', callOut: { to: 'desk', staySeconds: 9, source: 'spoof' } }]);
    applyActions([{ type: 'emit_event', event_name: 'call_out:ben', callOut: ['no'], data: { urgent: true } }]);
    applyActions([{ type: 'emit_event', event_name: 'x', callOut: { a: 1 }, data: { b: 2 } }]);
    assert.deepEqual(emitted, [['call_out:ana', { to: 'desk', staySeconds: 9, source: 'scenario' }],
        ['call_out:ben', { source: 'scenario' }], ['x', { source: 'scenario' }]]);
});
