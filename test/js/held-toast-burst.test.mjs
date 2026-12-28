// A panel or minigame holds info and success toasts and released them in one burst when it closed
// (m02: 18 toasts, including "Task Complete" and "PIN Accepted" from long before). Feedback toasts
// (options.kind 'feedback') held over 15 s are dropped at release, and more than 4 left fold into
// the newest 3 plus one "+N earlier updates" toast. Warnings and errors are never folded.
// Run with: node --test test/js/held-toast-burst.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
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
const { showNotification, dropAgedFeedback, collapseHeldNotifications, isFeedbackToast, FEEDBACK_MAX_HELD_MS, dropHeldUnlockFeedback, isQueuedDuplicate } = await import(dataUrl(notifSrc));

const entry = (title, type = 'success', options = {}, heldAt = 0) => {
    const e = [`msg ${title}`, type, title, 5000, false, options];
    e.heldAt = heldAt;
    return e;
};
const fb = (title, heldAt = 0) => entry(title, 'success', { kind: 'feedback' }, heldAt);

test('only an explicit feedback kind on an info or success toast is feedback', () => {
    assert.equal(isFeedbackToast('success', { kind: 'feedback' }), true);
    assert.equal(isFeedbackToast('info', { kind: 'feedback' }), true);
    assert.equal(isFeedbackToast('success', {}), false);
    assert.equal(isFeedbackToast('success', undefined), false);
    assert.equal(isFeedbackToast('warning', { kind: 'feedback' }), false);
    assert.equal(isFeedbackToast('error', { kind: 'feedback' }), false);
});

test('a feedback toast held over 15 s is dropped, a younger one stays', () => {
    const now = 100000;
    const q = [fb('PIN Accepted', now - FEEDBACK_MAX_HELD_MS - 1), fb('Unlocked', now - FEEDBACK_MAX_HELD_MS), fb('Item added', now - 1000)];
    assert.equal(dropAgedFeedback(q, now), 1);
    assert.deepEqual(q.map((e) => e[2]), ['Unlocked', 'Item added']);
});

test('a non-feedback toast is kept whatever its age', () => {
    const now = 1e6;
    const q = [entry('Task Complete', 'success', {}, 0), entry('Objective Updated', 'info', {}, 0),
        entry('Locked', 'warning', { kind: 'feedback' }, 0), entry('Oops', 'error', {}, 0), fb('Old feedback', 0)];
    assert.equal(dropAgedFeedback(q, now), 1);
    assert.deepEqual(q.map((e) => e[2]), ['Task Complete', 'Objective Updated', 'Locked', 'Oops']);
});

test('fix 6 R3: reopening an unlocked item drops a held unlock reaction, and only those', () => {
    const tagged = (title, itemId) => entry(title, 'success', { kind: 'feedback', itemId }, 0);
    const q = [tagged('PIN Accepted', 'pc1'), fb('Note Added'), entry('Task Complete', 'success', {}, 0),
        entry('PIN Accepted', 'success', {}, 0), tagged('Unlock Successful', 'pc1')];
    assert.equal(dropHeldUnlockFeedback(q, 'pc1'), 2);
    assert.deepEqual(q.map((e) => e[2]), ['Note Added', 'Task Complete', 'PIN Accepted']);
    // fix 7 R3: a held unlock toast for another item survives, and so does an untagged one
    const other = [tagged('PIN Accepted', 'safe2'), fb('PIN Accepted'), tagged('PIN Accepted', 'pc1')];
    assert.equal(dropHeldUnlockFeedback(other, 'pc1'), 1);
    assert.deepEqual(other.map((e) => e[5].itemId), ['safe2', undefined]);
    assert.equal(dropHeldUnlockFeedback(other, null), 0, 'no item id: no drop');
    // unlock-system.js asks for it whenever it sees an item that is already unlocked
    const src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    assert.equal(src.split('window.dropHeldUnlockFeedback?.(lockItemId(lockable))').length - 1, 6, 'both already-unlocked branches of handleUnlock, plus the two container opening paths of unlockTarget (fix 10), plus the log terminal opening after a swipe, plus a second tap that opens the log inside the window');
});

test('fix 8 R1: every unlock toast of every kind is tagged, so a reopen drops it', () => {
    const tagged = (title, itemId) => entry(title, 'success', { kind: 'feedback', itemId }, 0);
    // A held password toast for the reopened item goes; another item's survives, whatever the kind
    for (const title of ['Password Accepted', 'Biometric Unlock Successful', 'Access Granted', 'Lockpicking', 'Lock Picked', 'Unlock Successful']) {
        const q = [tagged(title, 'folderA'), tagged(title, 'folderB')];
        assert.equal(dropHeldUnlockFeedback(q, 'folderA'), 1, title);
        assert.deepEqual(q.map((e) => e[5].itemId), ['folderB'], title);
    }
    // Every raise of one of those titles in the unlock paths carries the same id the drop uses (fix 9: one helper)
    const idExpr = /itemId: lockItemId\((this\.)?lockable\)/;
    const titlesRe = /'(PIN Accepted|Password Accepted|Unlock Successful|Lockpicking|Lock Picked|Access Granted|Biometric Unlock Successful)'/;
    let seen = 0;
    for (const file of ['systems/unlock-system.js', 'systems/minigame-starters.js', 'minigames/biometrics/fingerprint-reader-minigame.js']) {
        const src = readFileSync(join(js, file), 'utf8');
        for (const m of src.matchAll(/gameAlert\??\.?\(([\s\S]*?)\);/g)) {
            const args = m[1];
            if (!titlesRe.test(args) || !/'success'/.test(args)) continue;
            assert.match(args, idExpr, `${file}: ${args.slice(0, 60)}`);
            seen++;
        }
    }
    assert.ok(seen >= 14, `found the unlock toast sites (${seen})`);
});

// fix 9 m1: a door sprite has no scenarioData id (doors.js sets only doorProperties), so its toasts
// were tagged null and a reopen never dropped them. lockItemId keys the doorway instead.
test('fix 9 m1: lockItemId keys objects by id and doors by doorway', async () => {
    const { lockItemId } = await import(dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')));
    assert.equal(lockItemId({ scenarioData: { id: 'safe1' } }), 'safe1');
    assert.equal(lockItemId({ id: 'keypad2' }), 'keypad2');
    assert.equal(lockItemId({}), null);
    assert.equal(lockItemId(null), null);
    const doorA = { doorProperties: { roomId: 'lobby', connectedRoom: 'office', direction: 'north' } };
    const doorB = { doorProperties: { roomId: 'lobby', connectedRoom: 'vault', direction: 'east' } };
    assert.equal(lockItemId(doorA), 'door:lobby:office');
    assert.notEqual(lockItemId(doorA), lockItemId(doorB));
    // fix 10 n1: the far side of the same doorway (rooms swapped, opposite direction) keys the same
    assert.equal(lockItemId(doorA), lockItemId({ doorProperties: { roomId: 'office', connectedRoom: 'lobby', direction: 'south' } }), 'both sides share one key');
    assert.equal(lockItemId(doorA), lockItemId({ doorProperties: { ...doorA.doorProperties } }), 'the same doorway keys the same');
});

// fix 10 item 7: the desktop or container opening is the feedback. Source-level, as the 'both
// already-unlocked branches' check above: both container opening paths drop this item's held
// unlock toast just before handleContainerInteraction, and the door branch of unlockTarget does not.
test('fix 10: unlockTarget drops the held unlock toast when it opens a desktop or container, not for a door', () => {
    const src = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    const drop = 'window.dropHeldUnlockFeedback?.(lockItemId(lockable))';
    const start = src.indexOf('export function unlockTarget(');
    const body = src.slice(start);
    const doorEnd = body.indexOf('} else {\n        // Handle item unlocking');
    assert.ok(doorEnd > 0, 'found the door/item split');
    assert.equal(body.slice(0, doorEnd).includes(drop), false, 'a door unlock keeps its toast');
    const opens = body.split('window.handleContainerInteraction(lockable);');
    assert.equal(opens.length, 3, 'two container opening paths');
    assert.ok(opens[0].slice(-400).includes(drop), 'desktop/container path 1 drops before it opens');
    assert.ok(opens[1].slice(-400).includes(drop), 'path 2 drops before it opens');
});

test('fix 10: a held "Password Accepted" for the opened PC is dropped; a door toast and another item stay', () => {
    const tagged = (title, itemId) => entry(title, 'success', { kind: 'feedback', itemId }, 0);
    const q = [tagged('Password Accepted', 'pcC'), tagged('Access Granted', 'door:lobby:office'), tagged('PIN Accepted', 'safe9')];
    assert.equal(dropHeldUnlockFeedback(q, 'pcC'), 1);
    assert.deepEqual(q.map((e) => e[5].itemId), ['door:lobby:office', 'safe9']);
});

test('fix 9 m1: a held door "Access Granted" is dropped on the reopened door only; two doors are not duplicates', async () => {
    const { lockItemId } = await import(dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')));
    const doorA = lockItemId({ doorProperties: { roomId: 'lobby', connectedRoom: 'office', direction: 'north' } });
    const doorB = lockItemId({ doorProperties: { roomId: 'lobby', connectedRoom: 'vault', direction: 'east' } });
    const tagged = (title, itemId) => entry(title, 'success', { kind: 'feedback', itemId }, 0);
    const q = [tagged('Access Granted', doorA), tagged('Access Granted', doorB)];
    assert.equal(dropHeldUnlockFeedback(q, doorA), 1);
    assert.deepEqual(q.map((e) => e[5].itemId), [doorB], "the other door's toast survives");
    const held = [tagged('Access Granted', doorA)];
    assert.equal(isQueuedDuplicate(held, 'msg Access Granted', 'success', 'Access Granted', { kind: 'feedback', itemId: doorB }), false);
    assert.equal(isQueuedDuplicate(held, 'msg Access Granted', 'success', 'Access Granted', { kind: 'feedback', itemId: doorA }), true);
});

test('fix 8 R5: two held toasts with the same words for different items are not duplicates', () => {
    const q = [entry('Correct PIN!', 'success', { kind: 'feedback', itemId: 'a' }, 0)];
    assert.equal(isQueuedDuplicate(q, 'msg Correct PIN!', 'success', 'Correct PIN!', { kind: 'feedback', itemId: 'b' }), false);
    assert.equal(isQueuedDuplicate(q, 'msg Correct PIN!', 'success', 'Correct PIN!', { kind: 'feedback', itemId: 'a' }), true);
});

test('four toasts or fewer pass unchanged', () => {
    const q = [entry('a'), entry('b'), entry('c'), entry('d')];
    assert.deepEqual(collapseHeldNotifications(q).map((e) => e[2]), ['a', 'b', 'c', 'd']);
});

const titles = (out) => out.map((e) => e[2] || e[0]);

test('over four plain toasts, the oldest fold until three are left; the fold toast comes last, low priority, 3 s', () => {
    const q = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t) => entry(t));
    const out = collapseHeldNotifications(q);
    assert.deepEqual(out.map((e) => e[2]), ['e', 'f', 'g', '']);
    const fold = out[3];
    assert.equal(fold[0], '+4 earlier updates (see Objectives)');
    assert.equal(fold[1], 'info');
    assert.equal(fold[3], 3000);
    assert.equal(fold[5].low, true);
    assert.equal(fold[5].foldCount, 4);
    assert.equal(collapseHeldNotifications(['a', 'b', 'c', 'd', 'e'].map((t) => entry(t)))[3][0], '+2 earlier updates (see Objectives)');
});

test('a single folded toast reads "+1 earlier update (see Objectives)"', () => {
    const q = ['a', 'b', 'c', 'd'].map((t) => entry(t));
    q.push(entry('W', 'warning'));
    const out = collapseHeldNotifications(q);
    assert.equal(out[out.length - 1][0], '+1 earlier update (see Objectives)');
    assert.deepEqual(titles(out), ['b', 'c', 'd', 'W', '+1 earlier update (see Objectives)']);
});

test('a kept info toast (the early catch\'s fall) is not folded into "earlier updates"', () => {
    const q = [entry('fall', 'info', { keep: true }), ...['a', 'b', 'c', 'd', 'e'].map((t) => entry(t))];
    assert.ok(collapseHeldNotifications(q).some((e) => e[2] === 'fall'));
});

test('warnings and errors are never folded and keep their order', () => {
    const q = [entry('a'), entry('W1', 'warning'), entry('b'), entry('E1', 'error'), entry('c'), entry('d'), entry('e'), entry('f')];
    const out = collapseHeldNotifications(q);
    assert.deepEqual(out.map((e) => e[2]), ['W1', 'E1', 'd', 'e', 'f', '']);
    assert.equal(out[5][0], '+3 earlier updates (see Objectives)');
});

test('five entries with two older warnings fold nothing', () => {
    const q = [entry('W1', 'warning'), entry('E1', 'error'), entry('a'), entry('b'), entry('c')];
    assert.deepEqual(collapseHeldNotifications(q).map((e) => e[2]), ['W1', 'E1', 'a', 'b', 'c']);
});

test('M1: verbatim, whole, action, hint, keep and immediate toasts survive a 10-toast burst', () => {
    const act = { action: { label: 'Crack', onPress() {} } };
    const protectedOnes = [
        entry('Overheard: Dana', 'info', { verbatim: true }),
        entry('Hash collected', 'info', act),
        entry('teach', 'info', { whole: true }),
        entry('hint', 'info', { hint: true }),
        entry('kept', 'info', { keep: true }),
        entry('Item Acquired', 'success', { immediate: true }),
    ];
    const plain = ['p1', 'p2', 'p3', 'p4'].map((t) => entry(t, 'success', { kind: 'feedback' }));
    const out = collapseHeldNotifications([...protectedOnes, ...plain]);
    for (const p of protectedOnes) assert.ok(out.includes(p), `${p[2]} kept`);
    assert.deepEqual(titles(out).slice(6, 9), ['p2', 'p3', 'p4']);
    assert.equal(out[out.length - 1][0], '+1 earlier update (see Objectives)');
    assert.equal(out.length, 10);
});

test('M1: a held gift and an overheard password stay, with a burst of feedback after them', () => {
    const q = [entry('Overheard: Dana', 'info', { verbatim: true }), entry('Gift', 'success', { immediate: true })];
    for (let i = 0; i < 8; i++) q.push(fb(`Feedback ${i}`));
    const out = collapseHeldNotifications(q);
    assert.deepEqual(titles(out), ['Overheard: Dana', 'Gift', 'Feedback 5', 'Feedback 6', 'Feedback 7', '+5 earlier updates (see Objectives)']);
});

test('M1: fold order is feedback first (oldest first), then other plain toasts, then completions last', () => {
    const q = [
        entry('Task Complete 1', 'success', { brief: true }),
        fb('Fb 1'),
        entry('New Objective', 'info'),
        entry('Objective Complete!', 'success', { overEpisode: true }),
        fb('Fb 2'),
        entry('Task Complete 2', 'success'),
        entry('Plain'),
    ];
    // 7 foldable, keep 3, fold 4: both feedback, then New Objective and Plain (other plain, oldest first)
    const out = collapseHeldNotifications(q);
    assert.deepEqual(titles(out), ['Task Complete 1', 'Objective Complete!', 'Task Complete 2', '+4 earlier updates (see Objectives)']);
    // completions fold only once nothing else is left to fold, oldest first
    const q3 = [1, 2, 3, 4, 5].map((n) => entry(`Task Complete ${n}`));
    q3.push(fb('Fb'));
    assert.deepEqual(titles(collapseHeldNotifications(q3)), ['Task Complete 3', 'Task Complete 4', 'Task Complete 5', '+3 earlier updates (see Objectives)']);
});

test('m3: a fold toast folded again adds its count, not 1 (2 earlier + 3 more fold to +5)', () => {
    const first = collapseHeldNotifications(['a0', 'a1', 'a2', 'a3', 'a4'].map((t) => entry(t)));
    const foldEntry = first[first.length - 1];
    assert.equal(foldEntry[0], '+2 earlier updates (see Objectives)');
    // a panel pulled it back (same options kept) and six more updates arrived
    const q = [foldEntry, ...['b0', 'b1', 'b2', 'b3', 'b4', 'b5'].map((t) => entry(t))];
    const out = collapseHeldNotifications(q);
    assert.deepEqual(titles(out).slice(0, 3), ['b3', 'b4', 'b5']);
    assert.equal(out[3][0], '+5 earlier updates (see Objectives)');
    assert.equal(out[3][5].foldCount, 5);
});

test('an 18-toast burst gives at most 4 toasts', () => {
    const now = 1e6;
    const q = [];
    for (let i = 0; i < 6; i++) q.push(fb(`Old feedback ${i}`, now - 60000));
    for (let i = 0; i < 6; i++) q.push(entry(`Task Complete ${i}`));
    for (let i = 0; i < 6; i++) q.push(fb(`Fresh ${i}`, now - 2000));
    assert.equal(q.length, 18);
    dropAgedFeedback(q, now);
    const out = collapseHeldNotifications(q);
    assert.ok(out.length <= 4, `got ${out.length}`);
    // all twelve are foldable: the six feedback toasts fold first, then the three oldest completions
    assert.deepEqual(out.slice(0, 3).map((e) => e[2]), ['Task Complete 3', 'Task Complete 4', 'Task Complete 5']);
    assert.equal(out[3][0], '+9 earlier updates (see Objectives)');
});

test('through showNotification and the release poll: stale feedback dropped, the rest collapsed, order kept', async () => {
    const shown = [];
    let overlay = { x: 1 };
    const el = () => {
        const n = {
            texts: [], classList: { add() {}, remove() {} }, style: {}, set innerHTML(v) { this.html = v; },
            querySelector: () => ({
                style: {}, addEventListener() {}, appendChild(c) { n.texts.push(c?.text); },
                set textContent(v) { n.texts.push(v); }, set innerHTML(v) { n.texts.push(v); }
            })
        };
        return n;
    };
    globalThis.document = {
        getElementById: (id) => (id === 'notification-container' ? { appendChild: (n) => shown.push(n), querySelectorAll: () => [] } : null),
        querySelector: (sel) => (sel === '.game-confirm-overlay' ? overlay : null),
        querySelectorAll: () => [],
        createElement: el, createTextNode: (text) => ({ text })
    };
    const realNow = Date.now;
    let t = 1e6;
    Date.now = () => t;
    try {
        showNotification('pin', 'success', 'PIN Accepted', 4000, { kind: 'feedback' });
        t += 16000;   // that feedback toast is now stale
        for (let i = 0; i < 7; i++) showNotification(`m${i}`, 'success', `Task Complete ${i}`, 5000);
        showNotification('warn', 'warning', 'Careful', 5000, { after: 'held' });
        assert.equal(shown.length, 0, 'all held while the panel is open');
        overlay = null;
        await new Promise((r) => setTimeout(r, 700));
    } finally { Date.now = realNow; }
    const html = shown.map((n) => n.texts.join('|'));
    assert.equal(shown.length, 5, 'three kept toasts, the warning and the fold toast');
    assert.ok(!html.some((h) => h.includes('PIN Accepted')), 'the stale PIN toast is dropped, not folded');
    ['Task Complete 4', 'Task Complete 5', 'Task Complete 6', 'Careful', '+4 earlier updates (see Objectives)']
        .forEach((t) => assert.equal(html.filter((h) => h.includes(t)).length >= 1, true, `${t} shown`));
});

// R2 review (M1, m1, m2, m3)
test('M1: a scenario hint (options.hint) survives a 10-toast burst, and the hint action passes it', () => {
    const hint = entry('Intelligence Received', 'info', { hint: true });
    const q = [hint, ...Array.from({ length: 10 }, (_, i) => entry(`u${i}`))];
    const out = collapseHeldNotifications(q);
    assert.ok(out.includes(hint), 'the hint is kept');
    assert.equal(titles(out).slice(-1)[0], '+7 earlier updates (see Objectives)');
    const src = readFileSync(join(js, 'systems/apply-actions.js'), 'utf8');
    const block = src.slice(src.indexOf("const hintMs = window.hintToastMs"), src.indexOf("console.log('[applyActions] hint:'"));
    const calls = block.split('window.gameAlert?.(').slice(1);
    assert.equal(calls.length, 3, 'three hint call sites');
    for (const c of calls) assert.match(c.slice(0, c.indexOf(');') + 2), /hint: true/, 'each hint call carries hint: true');
});

test('m1: one release draws at most one fold toast (an earlier fold toast folds first)', () => {
    const old = entry('+5 earlier updates (see Objectives)', 'info', { low: true, foldCount: 5 });
    // newer feedback sits before the old fold toast in the queue: it must not fold ahead of it
    const out = collapseHeldNotifications([fb('a'), fb('b'), old, fb('c'), fb('d')]);
    assert.equal(out.filter((e) => /^\+\d+ earlier update/.test(e[0])).length, 1, 'one fold toast');
    assert.equal(out[out.length - 1][5].foldCount, 6, 'old count 5 plus 1 more');
    assert.deepEqual(titles(out).slice(0, 3), ['b', 'c', 'd']);
});

test('m2: low asides fold before objective toasts and hints', () => {
    const q = [entry('New Objective', 'info'), entry('Intelligence Received', 'info'), entry('Social ready', 'info'),
        entry('aside', 'info', { low: true }), entry('Dropped x', 'info', { low: true })];
    const out = collapseHeldNotifications(q);
    assert.deepEqual(titles(out), ['New Objective', 'Intelligence Received', 'Social ready', '+2 earlier updates (see Objectives)']);
});

test('m3: fold order puts feedback before an older plain toast', () => {
    const q = [entry('New Objective', 'info'), fb('Fb'), entry('a'), entry('b'), entry('c')];
    // 5 foldable, keep 3, fold 2: the feedback and then the oldest plain one
    assert.deepEqual(titles(collapseHeldNotifications(q)), ['a', 'b', 'c', '+2 earlier updates (see Objectives)']);
    const q2 = [entry('New Objective', 'info'), fb('Fb'), entry('a'), entry('b')];
    q2.push(entry('c'));
    q2.splice(1, 0, entry('p'));
    // feedback newer than the plain toast: 6 foldable, fold 3 = Fb, then New Objective and p
    assert.deepEqual(titles(collapseHeldNotifications(q2)), ['a', 'b', 'c', '+3 earlier updates (see Objectives)']);
    // only one has to fold: the feedback goes, though it is newer than New Objective
    const q3 = [entry('New Objective', 'info'), fb('Fb'), entry('a'), entry('b')];
    assert.deepEqual(titles(collapseHeldNotifications([...q3, entry('c')]).slice(0, 3)), ['a', 'b', 'c']);
    const q4 = [entry('New Objective', 'info'), entry('x'), entry('y'), fb('Fb'), entry('W', 'warning'), entry('z', 'info', { whole: true })];
    assert.deepEqual(titles(collapseHeldNotifications(q4)), ['New Objective', 'x', 'y', 'W', 'z', '+1 earlier update (see Objectives)']);
});

test('m3: repeating a held feedback toast restarts its 15 s clock', async () => {
    const shown = [];
    let overlay = { x: 1 };
    const el = () => {
        const n = {
            texts: [], classList: { add() {}, remove() {} }, style: {}, set innerHTML(v) { this.html = v; },
            querySelector: () => ({
                style: {}, addEventListener() {}, appendChild(c) { n.texts.push(c?.text); },
                set textContent(v) { n.texts.push(v); }, set innerHTML(v) { n.texts.push(v); }
            })
        };
        return n;
    };
    globalThis.document = {
        getElementById: (id) => (id === 'notification-container' ? { appendChild: (n) => shown.push(n), querySelectorAll: () => [] } : null),
        querySelector: (sel) => (sel === '.game-confirm-overlay' ? overlay : null),
        querySelectorAll: () => [],
        createElement: el, createTextNode: (text) => ({ text })
    };
    const realNow = Date.now;
    let t = 2e6;
    Date.now = () => t;
    try {
        showNotification('pin again', 'success', 'PIN Accepted', 4000, { kind: 'feedback' });
        t += 14000;
        showNotification('pin again', 'success', 'PIN Accepted', 4000, { kind: 'feedback' });
        t += 2000;   // 16 s since the first, 2 s since the repeat
        overlay = null;
        await new Promise((r) => setTimeout(r, 700));
    } finally { Date.now = realNow; }
    assert.equal(shown.length, 1, 'the repeated feedback toast is shown, not dropped as stale');
});

test('m3: call-site tags: gifts and mid-chat lines are not feedback, the notes line and early RFID are', () => {
    const read = (rel) => readFileSync(join(js, rel), 'utf8');
    const lineWith = (rel, needle) => {
        const lines = read(rel).split('\n').filter((l) => l.includes(needle));
        assert.ok(lines.length > 0, `${rel} has ${needle}`);
        return lines;
    };
    for (const l of lineWith('systems/npc-game-bridge.js', "'Note Added'")) assert.doesNotMatch(l, /kind: 'feedback'/, 'NPC note gift');
    for (const l of lineWith('systems/inventory.js', 'window.gameAlert(noteAddedText(name)')) assert.doesNotMatch(l, /kind: 'feedback'/, 'announceNoteAdded');
    for (const l of lineWith('minigames/person-chat/person-chat-conversation.js', "'Access Granted'")) assert.doesNotMatch(l, /kind: 'feedback'/, 'mid-chat door');
    for (const l of lineWith('systems/interactions.js', 'added to inventory. You can now use it to pick locks.')) assert.doesNotMatch(l, /kind: 'feedback'/, 'lockpick line');
    assert.ok(lineWith('systems/unlock-system.js', "'Access Granted', 3000").some((l) => l.includes("late ? {} : { kind: 'feedback', immediate: true,")), 'late RFID line is untagged, early one tagged');
    const notes = lineWith('minigames/notes/notes-minigame.js', "'Note added to inventory'");
    assert.ok(notes.length >= 2 && notes.every((l) => /kind: 'feedback'/.test(l)), 'both notes-minigame lines tagged');
});
