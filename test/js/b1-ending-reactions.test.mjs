// B1: the CA end question waits for a due bark reaction (systems/ending-check.js reactionDue).
// Run with: node --test test/js/b1-ending-reactions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'b1-ending-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js',
    'systems/episode-starter.js', 'minigames/episode-runner/episode-model.js', 'systems/global-writer.js',
    'minigames/landing-page-builder/landing-page-model.js', 'minigames/landing-page-builder/landing-page-render.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'minigames/episode-runner/role-swap.js', 'systems/awareness-measure.js', 'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'utils/escape-html.js', 'utils/author-html.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const logs = [];
['info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
console.log = (...a) => { logs.push(a.join(' ')); };
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')));
await import(pathToFileURL(join(dir, 'systems/episode-starter.js')));

const FULL = { id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };
const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
let due = 0;
let clock = 0;
let scene = null;
function setup() {
    E._resetEndingCheck();
    window.gameState = { globalVariables: {} };
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    window.gameScenario = { social: { awarenessEpisode: FULL } };
    due = 0; clock = 0; scene = null;
    window.MinigameFramework = { get currentMinigame() { return scene; } };
    window.npcManager = { dueReactions: () => due };
    logs.length = 0;
}
// A manual scheduler and clock: each tick advances the clock by `step` ms
function rig(step = 500) {
    const queue = [];
    const deps = { config: window.breakEscapeConfig, schedule: (fn) => queue.push(fn), now: () => clock };
    const run = (n = 1) => { for (let i = 0; i < n && queue.length && !overlay(); i++) { clock += step; queue.shift()(); } };
    return { deps, run, queue };
}
const close = async (p) => { document.getElementById('ending-check-keep').click(); await p; };

test('no reaction due: the question opens at once, as before', async () => {
    setup();
    const r = rig();
    const asked = E.confirmCaEpisodeEnd(r.deps);
    assert.ok(overlay());
    await close(asked);
});

test('a due reaction holds the question from a kiosk close with no other scene, and it opens on the first tick after it clears', async () => {
    setup();
    due = 1;
    const r = rig();
    const asked = E.confirmCaEpisodeEnd(r.deps);
    assert.equal(overlay(), null);
    r.run(3);
    assert.equal(overlay(), null, 'still waiting on the reaction');
    due = 0;
    r.run(1);
    assert.ok(overlay());
    assert.ok(logs.some((l) => /question opened \(waited \d+ ms in total, \d+ ms on reactions\)/.test(l)));
    await close(asked);
});

test('a stuck reaction is cut off at CA_REACTION_WAIT_MS of wall-clock time', async () => {
    setup();
    due = 1;
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.ok(clock >= E.CA_REACTION_WAIT_MS && clock <= E.CA_REACTION_WAIT_MS + 1000, `opened at ${clock} ms`);
    await close(asked);
});

test('slow ticks still cap at 25 s of wall-clock time', async () => {
    setup();
    due = 1;
    const r = rig(5000);   // a throttled tab: one tick per 5 s
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 100) { r.run(1); ticks++; }
    assert.ok(ticks <= 7, `${ticks} slow ticks`);
    await close(asked);
});

test('the scene cap still applies with a reaction due', async () => {
    setup();
    due = 1;
    scene = { container: document.body };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 10000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.ok(ticks <= E.CA_WAIT_LIMIT + 2, `${ticks} ticks`);
    await close(asked);
});

test('a scene open for 40 s adds nothing to the reaction clock: the question then waits the full reaction cap', async () => {
    setup();
    due = 1;
    scene = { container: document.body };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    r.run(80);   // 40 s with a scene open
    assert.equal(overlay(), null);
    scene = null;
    const closedAt = clock;
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    const waited = clock - closedAt;
    assert.ok(waited >= E.CA_REACTION_WAIT_MS - 500, `waited ${waited} ms after the scene closed`);
    await close(asked);
});

test('a reask starts its reaction clock at zero', async () => {
    setup();
    due = 1;
    let r = rig(500);
    let asked = E.confirmCaEpisodeEnd(r.deps);
    while (!overlay()) r.run(1);
    await close(asked);
    // The player came back and finished again
    clock += 100000;
    r = rig(500);
    const t0 = clock;
    asked = E.confirmCaEpisodeEnd({ ...r.deps, reask: true });
    assert.equal(overlay(), null, 'waits again for the new reaction');
    r.run(10);
    assert.equal(overlay(), null, '5 s into the new wait is under the cap');
    assert.ok(clock - t0 < E.CA_REACTION_WAIT_MS);
    due = 0;
    r.run(1);
    assert.ok(overlay());
    await close(asked);
});

test('m2: when the cap fires the live reactions are expired, so the next ask opens at once', async () => {
    setup();
    due = 1;
    let expired = 0;
    window.npcManager = { dueReactions: () => due, expireReactions: () => { expired++; due = 0; } };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.equal(expired, 1);
    await close(asked);
    // a later ask (the player kept looking around) finds nothing due
    const again = E.confirmCaEpisodeEnd({ ...r.deps, reask: true });
    assert.ok(overlay(), 'opens with no wait');
    await close(again);
});

test('m3: the cap grows with each further held reaction, up to a ceiling', () => {
    setup();
    assert.equal(E.reactionCapMs(1), E.CA_REACTION_WAIT_MS);
    assert.equal(E.reactionCapMs(3), E.CA_REACTION_WAIT_MS + 2 * E.CA_REACTION_PER_MS);
    assert.equal(E.reactionCapMs(100), E.CA_REACTION_MAX_MS, 'never held forever');
    assert.ok(E.CA_REACTION_MAX_MS > E.CA_REACTION_WAIT_MS);
});

test('m3: a reaction whose voice is playing lifts the cap to the ceiling and is not cut at 25 s', async () => {
    setup();
    due = 1;
    window.npcManager = { dueReactions: () => due, reactionVoicePlaying: () => true, expireReactions: () => { due = 0; } };
    assert.equal(E.reactionCapMs(1), E.CA_REACTION_MAX_MS);
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    r.run(Math.ceil((E.CA_REACTION_WAIT_MS + 3000) / 500));
    assert.equal(overlay(), null, 'still waiting past the base cap');
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.ok(clock >= E.CA_REACTION_MAX_MS && clock <= E.CA_REACTION_MAX_MS + 1000, `opened at ${clock} ms`);
    await close(asked);
});

test('R2 m1: after a long voice the cap counts from its end, so the 800 ms tail is not cut', async () => {
    setup();
    let expired = 0;
    window.npcManager = {
        dueReactions: () => (clock < 41000 ? 1 : 0),          // the token settles 1 s after the voice ended
        reactionVoicePlaying: () => clock < 40000,             // a voice that ran 40 s, past the 25 s base cap
        expireReactions: () => { expired++; }
    };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.equal(expired, 0, 'the tail was not expired');
    assert.ok(clock >= 41000, `opened at ${clock} ms`);
    await close(asked);
});

test('R2 m1: a queued second reaction gets its own allowance after the first voice ends, and is not expired', async () => {
    setup();
    let expired = 0;
    window.npcManager = {
        dueReactions: () => (clock < 70000 ? 2 : 0),
        reactionVoicePlaying: () => clock < 40000,
        expireReactions: () => { expired++; }
    };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.equal(expired, 0, 'the second reaction was not expired at the old 34 s cap');
    await close(asked);
});

test('R2 m1: a voice that never ends still cannot hold the question past the ceiling plus the allowance', async () => {
    setup();
    let expired = 0;
    window.npcManager = { dueReactions: () => 1, reactionVoicePlaying: () => true, expireReactions: () => { expired++; } };
    const r = rig(500);
    const asked = E.confirmCaEpisodeEnd(r.deps);
    let ticks = 0;
    while (!overlay() && ticks < 1000) { r.run(1); ticks++; }
    assert.ok(overlay());
    assert.equal(expired, 1);
    assert.ok(clock <= E.CA_REACTION_MAX_MS + 1000, `opened at ${clock} ms`);
    await close(asked);
});
