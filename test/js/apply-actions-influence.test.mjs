// applyActions `influence` case (systems/apply-actions.js): hands the action to window.socialInfluence.applyAction
// with the source, refuses a missing npc or service with a warning, and survives a service that throws.
// Run with: node test/js/apply-actions-influence.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} }
};
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));

const capture = async (fn) => {
    const { log, warn } = console;
    const warnings = [];
    console.log = () => {}; console.warn = (...a) => warnings.push(a.join(' '));
    try { await fn(); } finally { console.log = log; console.warn = warn; }
    return warnings;
};

test('influence: the action goes to the service with its source', async () => {
    const seen = [];
    window.socialInfluence = { applyAction: (a, ctx) => { seen.push([a, ctx]); return { applied: true }; } };
    const action = { type: 'influence', npc: 'ada', delta: -10, reason: 'caught', window: 60, cap: 2 };
    const w = await capture(() => applyActions([action], { source: 'trigger:t1' }));
    assert.equal(w.length, 0);
    assert.equal(seen.length, 1);
    assert.equal(seen[0][0], action);
    assert.equal(seen[0][1].source, 'trigger:t1');
});

test('influence: no npc or no service warns and applies nothing', async () => {
    let calls = 0;
    window.socialInfluence = { applyAction: () => { calls++; } };
    let w = await capture(() => applyActions([{ type: 'influence', delta: -5 }, { type: 'influence', npc: '', delta: -5 }]));
    assert.equal(calls, 0);
    assert.equal(w.filter(x => x.includes('influence: no npc')).length, 2);
    delete window.socialInfluence;
    w = await capture(() => applyActions([{ type: 'influence', npc: 'ada', delta: -5 }]));
    assert.ok(w.some(x => x.includes('no social influence service')));
});

test('influence: a service that throws is caught and the next action still runs', async () => {
    window.socialInfluence = { applyAction: () => { throw new Error('boom'); } };
    let reached = 0;
    window.eventDispatcher = { on() {}, off() {}, emit: (name) => { if (name === 'after_influence') reached++; } };
    const w = await capture(() => applyActions([
        { type: 'influence', npc: 'ada', delta: -5 },
        { type: 'emit_event', event_name: 'after_influence' }
    ]));
    assert.ok(w.some(x => x.includes('influence failed')));
    assert.equal(reached, 1);
});
