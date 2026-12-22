// Chats still call flushHeldNotifications() after each line (E5), but while any chat is open
// (chatOpen: a person-chat, a phone call or thread) the flush is a no-op: toasts wait for the close
// and show spaced, the earned Task Complete first (toast plan P, reversing m09 F10). flushHeldEntries
// is the plain release for queues held by other panels. The np1 ordered queue is not touched here.
// Run with: node test/js/held-toast-flush-on-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const overlaySrc = readFileSync(join(js, 'utils/overlay-open.js'), 'utf8');

globalThis.window = {};
const notifSrc = readFileSync(join(js, 'systems/notifications.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(overlaySrc)}'`);
const mod = await import(dataUrl(notifSrc));

const entry = (title, type = 'success', options = {}, heldAt = 0) => {
    const e = [`msg ${title}`, type, title, 5000, false, options];
    e.heldAt = heldAt;
    return e;
};

test('flushHeldEntries renders every held toast in order and empties the queue', () => {
    assert.equal(typeof mod.flushHeldEntries, 'function', 'exported');
    const now = 1000;
    const q = [entry('Task Complete', 'success', {}, now), entry('Objective Updated', 'info', {}, now)];
    const shown = [];
    const n = mod.flushHeldEntries(q, (...args) => shown.push(args[2]), now);
    assert.equal(n, 2);
    assert.deepEqual(shown, ['Task Complete', 'Objective Updated']);
    assert.equal(q.length, 0);
});

test('flushHeldEntries drops an aged feedback toast and a toast whose staleIf says it is gone', () => {
    const now = 100000;
    const q = [
        entry('PIN Accepted', 'success', { kind: 'feedback' }, now - mod.FEEDBACK_MAX_HELD_MS - 1),
        entry('Gone', 'info', { staleIf: () => true }, now),
        entry('Task Complete', 'success', {}, now)
    ];
    const shown = [];
    mod.flushHeldEntries(q, (...args) => shown.push(args[2]), now);
    assert.deepEqual(shown, ['Task Complete']);
});

test('flushHeldEntries folds a long queue the way a close would', () => {
    const now = 1000;
    const q = Array.from({ length: 8 }, (_, i) => entry(`t${i}`, 'info', { kind: 'feedback' }, now));
    const shown = [];
    mod.flushHeldEntries(q, (...args) => shown.push(args[2]), now);
    assert.ok(shown.length < 8, 'folded');
    assert.equal(q.length, 0);
});

test('an empty queue flushes nothing', () => {
    assert.equal(mod.flushHeldEntries([], () => assert.fail('nothing to show'), 0), 0);
});

test('the chat code asks for a flush through window.flushHeldNotifications, and notifications.js exports it there', () => {
    assert.match(notifSrc, /window\.flushHeldNotifications = flushHeldNotifications/);
    assert.equal(typeof mod.flushHeldNotifications, 'function');
});

test('person-chat and phone-chat still call flush per line; it is a no-op while any chat is open', () => {
    const person = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    const body = person.slice(person.indexOf('async displayDialogueBlocksSequentially('));
    assert.match(body.slice(0, 800), /if \(blockIndex < blocks\.length\) window\.flushHeldNotifications\?\.\(\)/);
    assert.match(person, /Promise\.resolve\(run\)\.then\(\(\) => \{ if \(!this\._cleanedUp\) window\.flushHeldNotifications/);
    assert.match(person, /Person-chat holds a toast a line's tag raised until the chat closes/);
    const phone = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    assert.ok(phone.split('window.flushHeldNotifications?.()').length - 1 >= 3, '_runLineTags flushes before, after and once the tags settle');
    assert.match(phone, /While the call or thread is open \(chatOpen in notifications\.js\) the flush is a no-op/);
    assert.doesNotMatch(phone, /so "Task Complete" arrives with the line/);
    const flush = notifSrc.slice(notifSrc.indexOf('export function flushHeldNotifications'));
    assert.match(flush.slice(0, 400), /if \(chatOpen\(\)\) return 0/);
    assert.doesNotMatch(notifSrc, /conversationHoldsToasts\(\)\) return 0/, 'the engine no longer asks conversationHoldsToasts');
});

// Live m09 (run 5): a Task Complete sat 6.5 s behind Mission Updated and Objective Updated. The
// spaced release at a chat close (releaseSpaced) puts it first, with immediate; the plain release
// (flushHeldEntries, other panels) no longer marks it.
test('flushHeldEntries no longer lets a Complete skip the line; releaseSpaced puts it first with immediate', () => {
    const now = 1000;
    const q = [entry('Objective Updated', 'info', {}, now), entry('Task Complete', 'success', { overEpisode: true }, now)];
    const shown = [];
    mod.flushHeldEntries(q, (...args) => shown.push([args[2], args[5]?.immediate === true]), now);
    assert.deepEqual(shown, [['Objective Updated', false], ['Task Complete', false]]);
    const q2 = [entry('Objective Updated', 'info', {}, now), entry('Task Complete', 'success', { overEpisode: true }, now)];
    const first = [];
    mod.releaseSpaced(q2, (...args) => first.push([args[2], args[5]?.immediate === true]), now);
    assert.deepEqual(first, [['Task Complete', true]], 'only item 0 renders now; the rest wait their stamp');
    mod.clearWaitingToasts();
});
