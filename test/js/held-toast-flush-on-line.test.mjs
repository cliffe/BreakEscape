// E5: toasts are held while a chat is open, and released at the end of it. A "Task Complete" raised
// by a line of a phone call therefore showed only when the call closed (m09 HaX "Same hand.": about
// 190 s late). The hold stays, but flushHeldEntries() lets a chat release what is held each time a
// line is shown, so the toast arrives with its line. The np1 ordered queue is not touched here.
// Run with: node --test test/js/held-toast-flush-on-line.test.mjs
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

test('person-chat flushes the hold as each block is shown and when a line\'s tags settle; phone-chat flushes per line', () => {
    const person = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    const body = person.slice(person.indexOf('async displayDialogueBlocksSequentially('));
    assert.match(body.slice(0, 800), /if \(blockIndex < blocks\.length\) window\.flushHeldNotifications\?\.\(\)/);
    assert.match(person, /Promise\.resolve\(run\)\.then\(\(\) => \{ if \(!this\._cleanedUp\) window\.flushHeldNotifications/);
    const phone = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    assert.ok(phone.split('window.flushHeldNotifications?.()').length - 1 >= 3, '_runLineTags flushes before, after and once the tags settle');
});

// Live proof (test_phone_line_tags): complete_task raises its toast after a server round trip, once
// the per-line flushes have run, so it was held until the call closed. A short window after a line's
// tags lets info and success toasts raised in it show at once.
test('line toast window: info and success toasts raised just after a line skip the hold, later ones do not', () => {
    assert.equal(typeof mod.openLineToastWindow, 'function', 'exported');
    assert.equal(typeof mod.inLineToastWindow, 'function', 'exported');
    assert.equal(mod.inLineToastWindow('success', 1000), false, 'closed by default');
    mod.openLineToastWindow(6000, 1000);
    assert.equal(mod.inLineToastWindow('success', 2000), true);
    assert.equal(mod.inLineToastWindow('info', 6999), true);
    assert.equal(mod.inLineToastWindow('warning', 2000), false, 'only info and success');
    assert.equal(mod.inLineToastWindow('success', 7001), false, 'closes');
});

test('showNotification lets a toast in the line window past the hold; phone-chat opens the window with the tags', () => {
    assert.match(notifSrc, /inLineToastWindow\(type\)[\s\S]{0,200}renderNotification/);
    const phone = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    assert.match(phone, /window\.openLineToastWindow\?\.\(/);
});
