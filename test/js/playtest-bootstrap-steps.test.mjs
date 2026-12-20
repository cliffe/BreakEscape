// bootstrap's ordering (.claude/skills/playtest-scenario/scripts/bootstrap-steps.js).
// lab_physical_pentest playtests, finding E8: (a) after a reload the opening briefing
// opened under the session-resume overlay and bootstrap dealt with the briefing first,
// so it either reported briefingPending behind the overlay or stalled on a paused
// dialogue; (b) on a slow machine bootstrap returned settled before the world had
// loaded (room null), and the briefing opened one call later.
// Run with: bin/test-js test/js/playtest-bootstrap-steps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
const scripts = join(root, '.claude/skills/playtest-scenario/scripts');
const { nextBootstrapTarget, readBootstrapFacts, OPENING_WAIT_MS, isGameConfirm } = require(join(scripts, 'bootstrap-steps.js'));

const chat = { id: 'person-chat' };
const overlay = { id: 'session-resume-overlay', text: 'RESUME SESSION?', buttons: [{ label: 'Resume' }] };

test('the session overlay is handled before a minigame open underneath it', () => {
    assert.equal(nextBootstrapTarget({ overlayUp: true, mg: chat, bl: overlay, worldReady: true }), 'session-overlay');
    assert.equal(nextBootstrapTarget({ overlayUp: true, mg: { id: 'title-screen' }, bl: overlay }), 'session-overlay');
    assert.equal(nextBootstrapTarget({ overlayUp: true, mg: chat, bl: null }), 'wait-overlay', 'buttons not readable yet');
});

test('without the overlay: minigame, then other blocking UI', () => {
    assert.equal(nextBootstrapTarget({ mg: chat, bl: null }), 'minigame');
    assert.equal(nextBootstrapTarget({ mg: null, bl: { classes: 'tutorial-prompt-modal' } }), 'blocking');
});

test('nothing open is not clear until the world has loaded', () => {
    assert.equal(nextBootstrapTarget({ worldReady: false }), 'wait-world');
    assert.equal(nextBootstrapTarget({ worldReady: true }), 'clear');
});

test('a pending opening conversation is waited for, for a bounded time', () => {
    assert.equal(nextBootstrapTarget({ worldReady: true, openingPending: true, openingWaitedMs: 0 }), 'wait-opening');
    assert.equal(nextBootstrapTarget({ worldReady: true, openingPending: true, openingWaitedMs: OPENING_WAIT_MS }), 'clear');
});

test('readBootstrapFacts reads the page and never throws', () => {
    const saved = globalThis.window;
    try {
        globalThis.window = {};
        assert.deepEqual(readBootstrapFacts(), { overlayUp: false, mg: null, bl: null, worldReady: false, openingPending: false });
        globalThis.window = {
            breakEscapeSessionOverlayShowing: true,
            __test: { getState: () => ({ activeMinigame: chat, blockingUi: overlay, room: 'briefing_room' }) },
            npcManager: { hasPendingOpeningConversation: () => true },
        };
        assert.deepEqual(readBootstrapFacts(), { overlayUp: true, mg: chat, bl: overlay, worldReady: true, openingPending: true });
    } finally { globalThis.window = saved; }
});

test('the session script uses the ordering, and the bridge reports the overlay over a minigame', () => {
    const session = readFileSync(join(scripts, 'playtest-session.js'), 'utf8');
    assert.match(session, /const target = nextBootstrapTarget\(/);
    // Code review R2, E-m4: a page that cannot be read waits; it never counts as clear
    assert.match(session, /page\.evaluate\(readBootstrapFacts\)\.catch\(\(\) => \(\{ worldReady: false \}\)\);/);
    assert.equal(nextBootstrapTarget({ worldReady: false }), 'wait-world');
    assert.match(session, /const mg = target === 'session-overlay' \? null : facts\.mg;/);
    const state = readFileSync(join(root, 'public/break_escape/js/systems/test-bridge/state.js'), 'utf8');
    // With a minigame open only the ending question is reported (m10 blind part 3)
    assert.match(state, /blockingUi: \(mg && !sessionOverlayShowing\(\)\) \? \(endingCheckOverlayUi\(\) \|\| gameConfirmOverlayUi\(\)\) : detectBlockingUi\(\),/);
});

// lab_physical_pentest N4: converse closed the cloner's read screen that Len's line had
// just opened, so the tester never saw it.
test('converse leaves open a minigame the conversation opened; closes a finished chat; keeps an unnamed choice', async () => {
    const { converseEnding } = await import(join(scripts, 'bootstrap-steps.js')).then(m => m.default || m);
    assert.equal(converseEnding({ activeMinigameId: 'rfid' }), 'leave-minigame');
    assert.equal(converseEnding({ activeMinigameId: 'container' }), 'leave-minigame');
    assert.equal(converseEnding({ activeMinigameId: 'person-chat' }), 'close');
    assert.equal(converseEnding({ activeMinigameId: 'phone-chat' }), 'close');
    assert.equal(converseEnding({ activeMinigameId: null }), 'close');
    assert.equal(converseEnding({ pendingChoice: true, activeMinigameId: 'person-chat' }), 'leave-choice');
    assert.equal(converseEnding({ pendingChoice: true, closeAsked: true, activeMinigameId: 'person-chat' }), 'close');
    const session = readFileSync(join(scripts, 'playtest-session.js'), 'utf8');
    assert.match(session, /const ending = converseEnding\(\{ pendingChoice: !!pendingChoice, awaitingChoice: !!awaitingChoice, closeAsked: c\.close === true, activeMinigameId: nowActiveId \}\);/);
});

// m02 release gate m3: converse on the press terminal (phone-chat) closed it after one pick,
// because the thread types its next message after a delay and the empty panel read as "finished".
test('converse waits through an empty phone-chat panel, but not forever and not once ended', async () => {
    const { converseIdleAction, MAX_IDLE_WAITS } = await import(join(scripts, 'bootstrap-steps.js')).then(m => m.default || m);
    assert.equal(converseIdleAction({ idleWaits: 0 }), 'wait');
    assert.equal(converseIdleAction({ idleWaits: MAX_IDLE_WAITS - 1 }), 'wait');
    assert.equal(converseIdleAction({ idleWaits: MAX_IDLE_WAITS }), 'stop');
    assert.equal(converseIdleAction({ ended: true, idleWaits: 0 }), 'stop');
    const session = readFileSync(join(scripts, 'playtest-session.js'), 'utf8');
    assert.match(session, /converseIdleAction\(\{ ended: !!d\.ended, idleWaits \}\) === 'wait'/);
});

// ded-TCn2: converse with a named choice ("Where do I start") on the open phone briefing took the same
// choice, same line, until the session restarted. The third identical pick now stops it.
test('converse stops when the same choice is taken with the same line three times', async () => {
    const { recordPick, MAX_SAME_PICK } = await import(join(scripts, 'bootstrap-steps.js')).then(m => m.default || m);
    const counts = new Map();
    assert.equal(MAX_SAME_PICK, 3);
    assert.equal(recordPick(counts, 'Where do I start?', 'HaX: Hello').stop, false);
    assert.equal(recordPick(counts, 'Where do I start?', 'HaX: Hello').stop, false);
    assert.equal(recordPick(counts, 'Where do I start?', 'HaX: Hello').stop, true);
    // a different line on screen is progress, not a loop
    assert.equal(recordPick(counts, 'Where do I start?', 'HaX: Next').stop, false);
    const session = readFileSync(join(scripts, 'playtest-session.js'), 'utf8');
    assert.match(session, /recordPick\(pickRepeats, labels\[idx\], d\.text, undefined, \{ fresh: !seen\.has\(labels\[idx\]\) \}\)/);
    assert.match(session, /reason: repeatedPick \? 'repeated-choice'/);
});

test('a sticky-hub walk that revisits a hub is not a loop; a true loop still stops', async () => {
    const { recordPick } = await import(join(scripts, 'bootstrap-steps.js')).then(m => m.default || m);
    const counts = new Map();
    for (const l of ['A', 'B', 'C', 'D']) assert.equal(recordPick(counts, l, 'Hub?', 3, { fresh: true }).stop, false);
    assert.equal(recordPick(counts, 'A', 'Hub?', 3, { fresh: false }).stop, false);
    assert.equal(recordPick(counts, 'A', 'Hub?', 3, { fresh: false }).stop, false);
    assert.equal(recordPick(counts, 'A', 'Hub?', 3, { fresh: false }).stop, true);
});

test('pickConverseChoice walks a sticky hub instead of re-picking the first match', async () => {
  const { pickConverseChoice, converseEnding } = await import(join(scripts, 'bootstrap-steps.js')).then(m => m.default || m);
  const labels = ['Passwords', 'The devices', 'The door', 'File it'];
  const patterns = ['Passwords', 'devices', 'door', 'File it'];
  const chosen = new Set();
  const order = [];
  for (let i = 0; i < 4; i++) { const k = pickConverseChoice({ labels, patterns, chosen }); order.push(labels[k]); chosen.add(labels[k]); }
  assert.deepEqual(order, labels);
  // every match chosen: first match again (old behaviour)
  assert.equal(pickConverseChoice({ labels, patterns, chosen }), 0);
  // no match: -1
  assert.equal(pickConverseChoice({ labels, patterns: ['nope'], chosen }), -1);
  // ordered: pattern i serves pick i only
  assert.equal(pickConverseChoice({ labels, patterns, ordered: true, namedPicks: 2 }), 2);
  assert.equal(pickConverseChoice({ labels, patterns, ordered: true, namedPicks: 4 }), -1);
  // stale cut-off with choices up stays open unless close was asked
  assert.equal(converseEnding({ awaitingChoice: true }), 'leave-choice');
  assert.equal(converseEnding({ awaitingChoice: true, closeAsked: true }), 'close');
});

// Lodge live runs: bootstrap answered a rite confirm with its first button ("Go below") after a reload.
// Only where the deduction runtime or the doom bar is installed: other missions' ending and resume confirms
// ("End the mission now", "Keep going", "End now") are still answered as before.
test('isGameConfirm: deduction and doom confirms are left alone; tutorial, resume, plain dialogs and non-deduction missions are not', () => {
    const btn = (...l) => l.map((label) => ({ label }));
    const ded = { deduction: true, doom: false };
    const doom = { deduction: false, doom: true };
    const none = { deduction: false, doom: false };
    const rite = { id: 'confirm', text: "The water's in the undercroft. Go down now?", buttons: btn('Go below', 'Not yet') };
    assert.equal(isGameConfirm(rite, ded), true);
    assert.equal(isGameConfirm(rite, doom), true);
    assert.equal(isGameConfirm({ text: 'Start a fight with X?', buttons: btn('Not yet', 'Fight') }, ded), true);
    assert.equal(isGameConfirm({ id: 'ending-check-overlay', text: 'Before the mission ends', buttons: btn('Keep going', 'End the mission now') }, ded), true);
    assert.equal(isGameConfirm({ id: 'ending-check-overlay', text: 'Before you go on', buttons: btn('Finish them first', 'Go on now') }, ded), true);
    assert.equal(isGameConfirm({ id: 'ending-check-overlay', text: 'Before you go on', buttons: btn('Finish them first', 'Go on now') }, none), false);
    // no deduction runtime and no doom bar: never a game confirm, whatever the buttons say
    assert.equal(isGameConfirm(rite, none), false);
    assert.equal(isGameConfirm({ id: 'ending-check-overlay', text: 'Before the mission ends', buttons: btn('Keep going', 'End the mission now') }, none), false);
    assert.equal(isGameConfirm({ text: 'Resume?', buttons: btn('End now') }, none), false);
    assert.equal(isGameConfirm(rite), false);
    assert.equal(isGameConfirm(rite, null), false);
    assert.equal(isGameConfirm({ text: 'Welcome', classes: 'tutorial-prompt-modal', buttons: btn("NO, I'LL FIGURE IT OUT") }, ded), false);
    assert.equal(isGameConfirm({ id: 'session-resume-overlay', text: 'RESUME SESSION?', buttons: btn('Resume') }, ded), false);
    assert.equal(isGameConfirm({ text: 'Notice', buttons: btn('OK') }, ded), false);
    assert.equal(isGameConfirm(null, ded), false);
});
