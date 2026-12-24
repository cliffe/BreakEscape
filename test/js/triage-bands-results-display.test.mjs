// Marks engine display under scoring.choiceBands (the switch), results side: the weakest-skill
// counts, fair-to-notice rows and the real-messages count line. Without the switch every line
// reads as before.
// Run with: node test/js/triage-bands-results-display.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };

const root = new URL('../../', import.meta.url);
const js = 'public/break_escape/js/minigames/';
const { renderDebrief } = await import(new URL(`${js}episode-runner/debrief-view.js`, root));
const { scoreTriage } = await import(new URL(`${js}inbox-triage/triage-scoring.js`, root));
const { deskAnswers } = await import(new URL(`${js}episode-runner/desk-mode.js`, root));

const ON = { choiceBands: true, falseClaimsCost: true };

// ── item 1: count only signs from people the learner was asked about ───────────────────────────
const visitor = (id) => ({ id, from: { name: `Visitor ${id}`, address: `${id}@visit.example` }, subject: `Visitor ${id}`,
    truth: { isPhish: true, flags: ['no_escort', 'tailgating'], ifTrusted: 'They reach the floor.' } });

function weakLine(scoring, answers) {
    const messages = ['v1', 'v2', 'v3'].map(visitor);
    const set = { id: 'desk', title: 'Desk', scoringProfile: 'awareness', verifyVerdict: true, messages, ...(scoring ? { scoring } : {}) };
    const r = scoreTriage({ messages, answers, profile: 'awareness', scoring });
    const box = document.createElement('div');
    renderDebrief(box, { result: { ...r, answers }, set, folded: true });
    return box.querySelector('.aw-weakest')?.textContent ?? null;
}

test('item 1: under the switch a visitor never asked about adds no misses to the skill count', () => {
    const answers = [
        { id: 'v1', verdict: 'verify', flags: ['tailgating'] },
        { id: 'v2', verdict: 'verify', flags: ['tailgating'] },
        { id: 'v3', verdict: 'verify', flags: [], sheetless: true }
    ];
    assert.match(weakLine(ON, answers), /\(named 0 of 2\)/);
    assert.match(weakLine(null, answers), /\(named 0 of 3\)/);
});

test('item 1: deskAnswers marks an unanswered sign question as not asked under the switch only', () => {
    const cfg = { items: { v1: { verdict: 'g_v', flags: 'g_f', done: 'g_d' } } };
    const g = { g_v: 'report', g_f: '' };
    const msgs = [visitor('v1')];
    const on = deskAnswers(cfg, g, { scoring: ON }, msgs)[0];
    assert.equal(on.sheetless, true);
    assert.equal(on.unflagged, undefined);
    const off = deskAnswers(cfg, g, {}, msgs)[0];
    assert.equal(off.unflagged, true);
    assert.equal(off.sheetless, undefined);
    // A skipped log ("-") was asked: it stays unflagged either way.
    assert.equal(deskAnswers(cfg, { g_v: 'report', g_f: '-' }, { scoring: ON }, msgs)[0].unflagged, true);
});
