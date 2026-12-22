// Phone thread delta sync, client side (PHONE_STATE_DELTA_SYNC_PLAN slice 2). The real NPCManager and
// the real StateSync, with a fetch that stands in for the server: it applies whole forms and deltas
// by the plan's rules and answers phoneSeq / phoneResync. No Rails, no browser.
// Run with: node --test test/js/phone-state-delta.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-delta-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s
  .replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
  .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
globalThis.localStorage = { getItem: () => null, removeItem() {}, setItem() {} };
globalThis.inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const quiet = { log: () => {}, warn: () => {}, error: () => {}, info: () => {}, debug: () => {} };
const { StateSync, stableJson } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const clone = v => JSON.parse(JSON.stringify(v));
const bytes = v => Buffer.byteLength(JSON.stringify(v), 'utf8');
const row = (i, extra = {}) => ({ type: 'npc', text: `message number ${i}`, timestamp: 1000 + i, gameTime: i, read: true, ...extra });
const rows = (n, from = 0) => Array.from({ length: n }, (_, i) => row(from + i));

// ---- the stand-in server (plan 3.3, 3.4) ----------------------------------------------------
// Not modelled: Ruby's merge_phone_delta_entry also checks each overlap row against the stored row
// (phone_overlap_row_matches?). This stand-in has no overlap-row check, so the two-tab refusal is left to
// the slice 3 live proof.
function makeServer({ list = true } = {}) {
  const srv = { phone: {}, seqs: {}, bodies: [], answers: [], list, override: null };
  srv.cursor = id => {
    const len = srv.phone[id]?.history?.length || 0;
    return Number.isInteger(srv.seqs[id]) && srv.seqs[id] >= len ? srv.seqs[id] : len;
  };
  srv.handle = body => {
    srv.bodies.push(clone(body));
    const phoneSeq = {};
    const phoneResync = [];
    for (const [id, e] of Object.entries(body.phoneState || {})) {
      if ('history' in e) {
        if (e.history.length === 0 && e.pendingCall === null && !e.storyState) { delete srv.phone[id]; delete srv.seqs[id]; continue; }
        srv.phone[id] = clone(e);
        srv.seqs[id] = e.history.length;
        phoneSeq[id] = e.history.length;
      } else if (Number.isInteger(e.seq)) {
        const stored = srv.phone[id];
        const cursor = stored ? srv.cursor(id) : 0;
        const hist = stored ? stored.history : [];
        const firstPos = cursor - hist.length;
        const add = e.add || [];
        let ok = e.seq <= cursor && cursor - e.seq <= add.length;
        if (ok && e.seq > 0 && e.seq - 1 >= firstPos) {
          const r = hist[e.seq - 1 - firstPos];
          ok = !!r && Array.isArray(e.after) && e.after[0] === r.type && e.after[1] === (r.timestamp ?? 0) && e.after[2] === [...r.text].length;
        }
        if (!ok) { phoneResync.push(id); continue; }
        const skip = cursor - e.seq;
        const next = stored ? clone(stored) : { history: [] };
        for (const pos of e.read || []) { const r = next.history[pos - firstPos]; if (r && pos < cursor) r.read = true; }
        next.history.push(...clone(add.slice(skip)));
        next.history = next.history.slice(-150);
        for (const k of ['storyState', 'storyPath', 'currentKnot', 'lastEnteredKnot', 'preloadedKnot', 'deferredTags', 'deferredGlobals', 'deferredGlobalsBase', 'pendingCall']) {
          if (k in e) { if (e[k] === null) delete next[k]; else next[k] = clone(e[k]); }
        }
        srv.phone[id] = next;
        srv.seqs[id] = e.seq + add.length;
        phoneSeq[id] = e.seq + add.length;
      }
    }
    let answer = { success: true };
    if (list && Object.keys(phoneSeq).length) answer.phoneSeq = phoneSeq;
    if (phoneResync.length) answer.phoneResync = phoneResync;
    if (srv.override) answer = srv.override(answer, body) || answer;
    srv.answers.push(clone(answer));
    return answer;
  };
  return srv;
}

let srv;
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  const json = srv.handle(body);
  return { ok: true, status: 200, statusText: '', json: async () => json };
};

function setup({ list = true, saved = null, seq = null, contacts = [] } = {}) {
  srv = makeServer({ list });
  const nm = new NPCManager({ on() {}, off() {}, emit() {} });
  const sync = new StateSync();
  Object.assign(globalThis.window, {
    gameState: { globalVariables: {}, notes: [] },
    currentPlayerRoom: 'lobby',
    gameClock: { exportState: () => ({ elapsedMs: 600000 }) },
    npcManager: nm
  });
  Object.assign(console, quiet);
  for (const id of contacts) nm.npcs.set(id, { id, npcType: 'phone' });
  if (saved) {
    srv.phone = clone(saved);
    for (const [id, e] of Object.entries(saved)) { srv.seqs[id] = seq && seq[id] !== undefined ? seq[id] : e.history.length; nm.npcs.set(id, { id, npcType: 'phone', storyPath: e.storyPath }); }
    nm.restorePhoneState(clone(saved), { keyOf: stableJson, seq });
  }
  return { nm, sync };
}
const phoneOf = req => req.body.phoneState;
const last = () => srv.bodies[srv.bodies.length - 1];
const thread = (nm, id) => nm.conversationHistory.get(id);
const stateEntry = (n, extra = {}) => ({ history: rows(n), ...extra });
const settle = () => new Promise(r => setTimeout(r, 5));

// ---- golden: no server-stated cursor means today's behaviour ----------------------------------

test('golden: with no cursor from the server, export is the whole form and confirm is today\'s', async () => {
  const { nm, sync } = setup({ list: false, contacts: ['hax'] });
  nm.conversationHistory.set('hax', rows(3));
  nm.npcs.get('hax').storyState = '{"s":1}';
  nm.npcs.get('hax').storyPath = 'p.json';
  const whole = clone(nm._phoneStateEntry(nm.npcs.get('hax')));
  assert.deepEqual(nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }), { hax: whole });
  await sync.sync();
  assert.deepEqual(last().phoneState, { hax: whole });
  // Confirmed (as today); one more row goes whole again because no cursor was ever stated
  nm.conversationHistory.get('hax').push(row(3));
  await sync.sync();
  assert.ok('history' in last().phoneState.hax, 'still the whole form');
  assert.equal(last().phoneState.hax.history.length, 4);
  await sync.sync();
  assert.equal(srv.bodies.length, 2, 'confirmed, nothing resent');
  // The pre-delta contract: export, mark with no answer keys, key matches
  const nm2 = new NPCManager({ on() {}, off() {}, emit() {} });
  nm2.npcs.set('a', { id: 'a', npcType: 'phone' });
  nm2.conversationHistory.set('a', rows(2));
  const exported = nm2.exportPhoneState({ onlyChanged: true });
  assert.deepEqual(nm2.markPhoneStateSynced(exported), []);
  assert.deepEqual(nm2.exportPhoneState({ onlyChanged: true }), {});
});

// ---- armed from the bootstrap ---------------------------------------------------------------

test('armed from the bootstrap: one new row is { seq, after, add } and under 450 bytes on a 100-row thread', async () => {
  const saved = { hax: stateEntry(100, { storyState: 'x'.repeat(1700), storyPath: 'p.json', currentKnot: 'start' }) };
  const { nm, sync } = setup({ saved, seq: { hax: 100 } });
  assert.equal(sync.buildChanges()?.body.phoneState, undefined, 'an unchanged thread never rides the first sync');
  nm.conversationHistory.get('hax').push(row(100, { read: false }));
  await sync.sync();
  const e = last().phoneState.hax;
  assert.deepEqual(Object.keys(e), ['seq', 'after', 'add']);
  assert.equal(e.seq, 100);
  assert.deepEqual(e.after, ['npc', 1099, row(99).text.length]);
  assert.equal(e.add.length, 1);
  assert.equal(e.add[0].text, row(100).text);
  assert.ok(bytes(last().phoneState) < 450, `delta body ${bytes(last().phoneState)} bytes`);
  assert.equal(srv.phone.hax.history.length, 101);
  assert.equal(srv.cursor('hax'), 101);
});

test('first save of a new contact is whole; listed in phoneSeq the next change is a delta, unlisted it is whole again', async () => {
  const { nm, sync } = setup({ contacts: ['ghost'] });
  nm.conversationHistory.set('ghost', rows(2));
  await sync.sync();
  assert.ok('history' in last().phoneState.ghost);
  nm.conversationHistory.get('ghost').push(row(2));
  await sync.sync();
  assert.deepEqual(Object.keys(last().phoneState.ghost), ['seq', 'after', 'add']);
  assert.equal(last().phoneState.ghost.seq, 2);

  const old = setup({ list: false, contacts: ['ghost'] });
  old.nm.conversationHistory.set('ghost', rows(2));
  await old.sync.sync();
  old.nm.conversationHistory.get('ghost').push(row(2));
  await old.sync.sync();
  assert.ok('history' in last().phoneState.ghost, 'no cursor stated: whole form');
});

test('an unconfirmed delta is rebuilt with all unconfirmed rows; a confirmed delta is not resent', async () => {
  const saved = { hax: stateEntry(5) };
  const { nm, sync } = setup({ saved, seq: { hax: 5 } });
  nm.conversationHistory.get('hax').push(row(5));
  srv.override = () => { throw new Error('network down'); };
  await sync.sync().catch(() => {});
  assert.equal(last().phoneState.hax.add.length, 1);
  nm.conversationHistory.get('hax').push(row(6));
  srv.override = null;
  // the failed request never reached the server's state in this stand-in, so the retry carries both rows
  srv.phone = clone(saved); srv.seqs = { hax: 5 };
  await sync.sync();
  assert.deepEqual(last().phoneState.hax.add.map(r => r.timestamp), [1005, 1006]);
  assert.equal(last().phoneState.hax.seq, 5);
  const n = srv.bodies.length;
  await sync.sync();
  assert.equal(srv.bodies.length, n, 'confirmed through the real StateSync: nothing resent');
  assert.equal(nm._phoneAck.get('hax').acked, 7);
});

// ---- marker and needs-whole -----------------------------------------------------------------

test('a slot-only contact whose delta was refused then clears its slot exports the marker; the flag alone exports', async () => {
  const saved = { agent: { history: [], pendingCall: { forced: [], live: null, voicemails: [], callback: null } } };
  const { nm, sync } = setup({ saved, seq: { agent: 0 } });
  const npc = nm.npcs.get('agent');
  npc.pendingCall = { forced: [{ id: 'c1' }], live: null, voicemails: [], callback: null };
  nm.requirePhoneResync(['agent']);
  assert.ok(nm._phoneNeedsWhole.has('agent'));
  // slot clears while it waits for a whole form
  npc.pendingCall = null;
  const out = nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson });
  assert.deepEqual(out.agent, { history: [], pendingCall: null }, 'the marker, not nothing');
  await sync.sync();
  assert.ok(!nm._phoneNeedsWhole.has('agent'), 'cleared when the marker is confirmed');
  assert.equal(srv.phone.agent, undefined);

  // the flag alone makes a contact export even when its sent key matches
  const b = setup({ saved: { hax: stateEntry(3) }, seq: { hax: 3 } });
  assert.deepEqual(b.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }), {});
  b.nm.requirePhoneResync(['hax']);
  assert.ok('history' in b.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax);
});

test('whole form confirmed with 180 rows in memory and 150 listed: base is -30 and the next delta lines up', async () => {
  const { nm, sync } = setup({ contacts: ['hax'] });
  nm.conversationHistory.set('hax', rows(180));
  await sync.sync();
  assert.equal(last().phoneState.hax.history.length, 150);
  assert.equal(nm._phoneAck.get('hax').base, -30);
  assert.equal(nm._phoneAck.get('hax').acked, 150);
  nm.conversationHistory.get('hax').push(row(180));
  await sync.sync();
  const e = last().phoneState.hax;
  assert.equal(e.seq, 150);
  assert.deepEqual(e.after, ['npc', 1179, row(179).text.length]);
  assert.equal(e.add.length, 1);
  assert.equal(e.add[0].timestamp, 1180);
  assert.equal(srv.cursor('hax'), 151);
});

test('after counts code points, and a 4,001-character row is counted at 4000', async () => {
  const astral = { ...row(0), text: 'ab\u{1F600}\u{1F600}' };
  const long = { ...row(1), text: 'x'.repeat(4001) };
  for (const [r, want] of [[astral, 4], [long, 4000]]) {
    const { nm, sync } = setup({ contacts: ['hax'] });
    nm.conversationHistory.set('hax', [r]);
    await sync.sync();
    nm.conversationHistory.get('hax').push(row(9));
    await sync.sync();
    assert.equal(last().phoneState.hax.after[2], want);
    assert.equal(srv.cursor('hax'), 2, 'the stand-in server accepted the fingerprint');
  }
});

test('rolled-back server: a delta answered with no phoneSeq is not confirmed, requestSoon fires, whole next and then stays whole', async () => {
  const saved = { hax: stateEntry(4) };
  const { nm, sync } = setup({ saved, seq: { hax: 4 } });
  let soon = 0;
  sync.requestSoon = () => { soon++; };
  srv.list = false; // answers state no cursor from now on
  const realHandle = srv.handle;
  srv.override = a => { delete a.phoneSeq; delete a.phoneResync; return a; };
  nm.conversationHistory.get('hax').push(row(4));
  await sync.sync();
  assert.ok('seq' in last().phoneState.hax && !('history' in last().phoneState.hax));
  assert.equal(soon, 1, 'requestSoon was called');
  assert.ok(nm._phoneNeedsWhole.has('hax'));
  await sync.sync();
  assert.ok('history' in last().phoneState.hax, 'whole form next');
  assert.ok(!nm._phoneNeedsWhole.has('hax'));
  nm.conversationHistory.get('hax').push(row(5));
  await sync.sync();
  assert.ok('history' in last().phoneState.hax, 'stays whole while nothing is listed');
  assert.ok(realHandle);
});

test('a delta listed with a different number is not confirmed, whole next', async () => {
  const saved = { hax: stateEntry(4) };
  const { nm, sync } = setup({ saved, seq: { hax: 4 } });
  srv.override = a => { if (a.phoneSeq) a.phoneSeq.hax += 3; return a; };
  nm.conversationHistory.get('hax').push(row(4));
  await sync.sync();
  assert.ok(nm._phoneNeedsWhole.has('hax'));
  srv.override = null;
  await sync.sync();
  assert.ok('history' in last().phoneState.hax);
});

test('a whole form listed with fewer rows than it carried is confirmed but not armed', async () => {
  const { nm, sync } = setup({ contacts: ['hax'] });
  srv.override = a => { a.phoneSeq = { hax: 1 }; return a; };
  nm.conversationHistory.set('hax', rows(3));
  await sync.sync();
  assert.equal(nm._phoneAck.has('hax'), false);
  const n = srv.bodies.length;
  await sync.sync();
  assert.equal(srv.bodies.length, n, 'confirmed');
  nm.conversationHistory.get('hax').push(row(3));
  await sync.sync();
  assert.ok('history' in last().phoneState.hax, 'not armed, so whole');
});

// ---- read marks and fields ------------------------------------------------------------------

test('a history-only contact cleared to nothing sends the marker next sync and the server entry goes', async () => {
  const { nm, sync } = setup({ saved: { hax: stateEntry(3) }, seq: { hax: 3 } });
  assert.ok(srv.phone.hax);
  nm.clearConversationHistory('hax');
  await sync.sync();
  assert.deepEqual(last().phoneState.hax, { history: [], pendingCall: null });
  assert.equal(srv.phone.hax, undefined, 'the server entry is gone');
  assert.ok(!nm._phoneNeedsWhole.has('hax'));
});

test('a needs-whole flag raised after a whole form was exported survives its confirmation (cleared while in flight)', () => {
  const { nm } = setup({ contacts: ['hax'] });
  nm.conversationHistory.set('hax', rows(3));
  const sent = nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson });
  assert.ok('history' in sent.hax && sent.hax.history.length === 3);
  nm.clearConversationHistory('hax'); // the form is in flight
  nm.markPhoneStateSynced(sent, { keyOf: stableJson, serverSeq: { hax: 3 } });
  assert.ok(nm._phoneNeedsWhole.has('hax'), 'the later flag is not cleared by the earlier form');
  assert.deepEqual(nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, { history: [], pendingCall: null }, 'the marker goes next');
  // and a confirmation with no flag raised in between still clears it
  const b = setup({ contacts: ['hax'] });
  b.nm.conversationHistory.set('hax', rows(3));
  b.nm.requirePhoneResync(['hax']);
  const whole = b.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson });
  b.nm.markPhoneStateSynced(whole, { keyOf: stableJson, serverSeq: { hax: 3 } });
  assert.ok(!b.nm._phoneNeedsWhole.has('hax'));
});

test('a confirmed row now unread that the server holds as read goes whole even when a field also changed', () => {
  const { nm } = setup({ saved: { hax: stateEntry(4) }, seq: { hax: 4 } });
  nm.conversationHistory.get('hax')[1].read = false;
  nm.npcs.get('hax').storyState = 'a story state';
  const e = nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax;
  assert.ok('history' in e, 'whole, not a delta that cannot say "unread"');
});

test('a delta with nothing to say goes whole (a filtered row shifts the raw 150-row window)', () => {
  const { nm } = setup({ saved: { hax: stateEntry(150) }, seq: { hax: 150 } });
  nm.conversationHistory.get('hax').push({ type: 'npc', text: '', timestamp: 2000, read: true });
  const e = nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax;
  assert.ok(e && 'history' in e, 'whole, not an empty delta');
});

test('an empty whole form answered { id: 0 } arms the contact: the next change is a delta at seq 0 with no after', async () => {
  const { nm, sync } = setup({ contacts: ['hax'] });
  nm.npcs.get('hax').storyState = 'a story state';
  nm.npcs.get('hax').storyPath = 'p.json';
  await sync.sync();
  assert.deepEqual(last().phoneState.hax.history, []);
  assert.equal(srv.answers[srv.answers.length - 1].phoneSeq.hax, 0);
  nm.conversationHistory.set('hax', [row(0)]);
  await sync.sync();
  const e = last().phoneState.hax;
  assert.deepEqual(Object.keys(e), ['seq', 'add']);
  assert.equal(e.seq, 0);
  assert.equal(e.after, undefined);
});

test('opening a thread sends read with the unread positions; reading one of two sends one position', async () => {
  const unread = Array.from({ length: 30 }, (_, i) => row(i, { read: false }));
  const { nm, sync } = setup({ saved: { hax: { history: unread } }, seq: { hax: 30 } });
  nm.conversationHistory.get('hax').forEach(r => { r.read = true; });
  await sync.sync();
  let e = last().phoneState.hax;
  assert.deepEqual(e.read, Array.from({ length: 30 }, (_, i) => i));
  assert.equal(e.add, undefined);
  assert.ok(srv.phone.hax.history.every(r => r.read));

  const two = setup({ saved: { hax: { history: [row(0, { read: false }), row(1, { read: false })] } }, seq: { hax: 2 } });
  two.nm.conversationHistory.get('hax')[1].read = true;
  await two.sync.sync();
  assert.deepEqual(last().phoneState.hax.read, [1]);
});

test('a field change alone sends only that field; a cleared call slot sends pendingCall null', async () => {
  const saved = { hax: stateEntry(3, { currentKnot: 'start', storyState: '{"a":1}', storyPath: 'p.json', pendingCall: { forced: [], live: null, voicemails: [], callback: null } }) };
  const { nm, sync } = setup({ saved, seq: { hax: 3 } });
  const npc = nm.npcs.get('hax');
  Object.assign(npc, { currentKnot: 'start', storyState: '{"a":1}', storyPath: 'p.json', pendingCall: clone(saved.hax.pendingCall) });
  assert.equal(sync.buildChanges()?.body.phoneState, undefined, 'nothing changed yet');
  npc.currentKnot = 'second';
  await sync.sync();
  let e = last().phoneState.hax;
  assert.deepEqual(Object.keys(e), ['seq', 'after', 'currentKnot']);
  assert.equal(e.currentKnot, 'second');
  npc.pendingCall = null;
  await sync.sync();
  e = last().phoneState.hax;
  assert.deepEqual(e, { seq: 3, after: e.after, pendingCall: null });
  assert.equal(srv.phone.hax.pendingCall, undefined);
});

// ---- whole-form triggers --------------------------------------------------------------------

test('cleared thread, changeStoryPath, an edited old row, a restored row with a filled timestamp, and 150+ unconfirmed rows all go whole', async () => {
  const fresh = () => setup({ saved: { hax: stateEntry(10) }, seq: { hax: 10 } });
  let t = fresh();
  t.nm.clearConversationHistory('hax');
  t.nm.conversationHistory.get('hax').push(row(50));
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'cleared and refilled');

  t = fresh();
  t.nm.clearNPCHistory('hax');
  t.nm.conversationHistory.get('hax').push(...rows(10));
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'clearNPCHistory');

  t = fresh();
  try { t.nm._handleEventMapping('hax', 'x', { changeStoryPath: 'new.json' }, {}); } catch (e) { /* later steps need a game */ }
  assert.equal(t.nm.npcs.get('hax').storyPath, 'new.json', 'the handler ran');
  assert.ok(t.nm._phoneNeedsWhole.has('hax'), 'changeStoryPath flags the contact');
  t.nm.conversationHistory.get('hax').push(row(60));
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'changeStoryPath goes whole');

  t = fresh();
  t.nm.conversationHistory.get('hax')[3] = { ...row(3), text: 'rewritten' };
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'an old row changed');

  // reclassified old row: restore turns a "You: " line the server holds as npc into a player row
  const old = { history: [{ type: 'npc', text: 'You: ok then', timestamp: 5, read: true }] };
  t = setup({ saved: { hax: old }, seq: { hax: 1 } });
  t.nm.conversationHistory.get('hax').push(row(1));
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'reclassified old row');

  // a saved row with no timestamp gets Date.now() on restore
  t = setup({ saved: { hax: { history: [{ type: 'npc', text: 'no stamp', read: true }] } }, seq: { hax: 1 } });
  t.nm.conversationHistory.get('hax').push(row(1));
  assert.ok('history' in t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax, 'timestamp filled');

  t = fresh();
  t.nm.conversationHistory.get('hax').push(...rows(151, 100));
  const whole = t.nm.exportPhoneState({ onlyChanged: true, keyOf: stableJson }).hax;
  assert.ok('history' in whole && whole.history.length === 150, 'over 150 unconfirmed');
});

test('unregisterNPC flags the contact for a whole form', () => {
  const t = setup({ saved: { hax: stateEntry(4) }, seq: { hax: 4 } });
  t.nm.unregisterNPC('hax');
  assert.ok(t.nm._phoneNeedsWhole.has('hax'));
});

// ---- phoneResync ----------------------------------------------------------------------------

test('phoneResync: that contact goes whole next, others in the same body are confirmed; the flag survives a failed whole PUT', async () => {
  const saved = { a: stateEntry(3), b: stateEntry(3) };
  const { nm, sync } = setup({ saved, seq: { a: 3, b: 3 } });
  nm.conversationHistory.get('a').push(row(3));
  nm.conversationHistory.get('b').push(row(3));
  srv.phone.a = stateEntry(1); srv.seqs.a = 1; // the server lost track of a: its delta is refused
  let soon = 0;
  sync.requestSoon = () => { soon++; };
  await sync.sync();
  assert.deepEqual(srv.answers[0].phoneResync, ['a']);
  assert.ok(nm._phoneNeedsWhole.has('a') && !nm._phoneNeedsWhole.has('b'));
  assert.equal(nm._phoneAck.get('b').acked, 4, 'b confirmed');
  assert.ok(soon >= 1);
  // the whole form fails first
  srv.override = () => { throw new Error('down'); };
  await sync.sync().catch(() => {});
  assert.ok('history' in last().phoneState.a);
  assert.ok(nm._phoneNeedsWhole.has('a'), 'survives a failed whole-form PUT');
  srv.override = null;
  await sync.sync();
  assert.ok('history' in last().phoneState.a);
  assert.ok(!nm._phoneNeedsWhole.has('a'), 'cleared when confirmed');
  assert.equal(last().phoneState.b, undefined, 'b not resent');
});

test('a stale answer with phoneResync still flags the contact; an id that is not a contact is ignored', async () => {
  const { nm, sync } = setup({ saved: { hax: stateEntry(2) }, seq: { hax: 2 } });
  sync.requestSoon = () => {};
  nm.conversationHistory.get('hax').push(row(2));
  srv.override = () => ({ success: true, stale: true, phoneResync: ['hax', 'nobody', 42, '__proto__'] });
  await sync.sync();
  assert.ok(nm._phoneNeedsWhole.has('hax'));
  assert.equal(nm._phoneNeedsWhole.size, 1, 'unknown and non-string ids ignored');
  assert.equal(nm._phoneAck.get('hax').acked, 2, 'a stale answer confirms nothing');
});

test('a reduced flush whose answer carries phoneResync flags the contact and confirms nothing', async () => {
  const { nm, sync } = setup({ saved: { hax: stateEntry(2) }, seq: { hax: 2 } });
  sync.requestSoon = () => {};
  nm.conversationHistory.get('hax').push(row(2));
  window.gameState.notes = [{ id: 'big', title: 'B', text: 'x'.repeat(70000) }];
  srv.override = () => ({ success: true, phoneResync: ['hax'] });
  sync.flush();
  await settle();
  const body = last();
  assert.equal(body.notes, undefined, 'the flush was reduced');
  assert.ok(body.phoneState.hax.seq === 2, 'it kept the phone delta');
  assert.ok(nm._phoneNeedsWhole.has('hax'));
  assert.equal(nm._phoneAck.get('hax').acked, 2, 'confirmed nothing');
});

test('notSaved phoneState: nothing confirmed, nothing flagged, the delta is resent', async () => {
  const { nm, sync } = setup({ saved: { hax: stateEntry(2) }, seq: { hax: 2 } });
  nm.conversationHistory.get('hax').push(row(2));
  srv.override = a => ({ ...a, notSaved: ['phoneState'] });
  await sync.sync();
  assert.equal(nm._phoneNeedsWhole.size, 0);
  assert.equal(nm._phoneAck.get('hax').acked, 2);
  srv.override = null;
  srv.phone.hax = stateEntry(2); srv.seqs.hax = 2;
  await sync.sync();
  assert.deepEqual(Object.keys(last().phoneState.hax), ['seq', 'after', 'add'], 'the same delta again');
});

test('hidden-flush guard: two flushes of the same unconfirmed change send once', async () => {
  const { nm, sync } = setup({ saved: { hax: stateEntry(2) }, seq: { hax: 2 } });
  nm.conversationHistory.get('hax').push(row(2));
  const keyA = stableJson({ phoneState: sync.buildChanges().body.phoneState });
  const keyB = stableJson({ phoneState: sync.buildChanges().body.phoneState });
  assert.equal(keyA, keyB, 'rebuilding an unconfirmed delta gives the same value');
  const realFetch = globalThis.fetch;
  let calls = 0, release;
  const gate = new Promise(res => { release = res; });
  globalThis.fetch = async (url, init) => { calls++; await gate; return realFetch(url, init); };
  try {
    sync.flush({ reason: 'hidden' });
    sync.flush({ reason: 'pagehide' });
    await settle();
    assert.equal(calls, 1, 'the pagehide behind a hidden flush still in flight does not send the same change again');
  } finally {
    release();
    await settle();
    globalThis.fetch = realFetch;
  }
});

// ---- load path ------------------------------------------------------------------------------

test('reload over 150 rows: base is seq - 150 and the next delta matches what the server holds', async () => {
  const saved = { hax: { history: rows(150, 40) } };
  const { nm, sync } = setup({ saved, seq: { hax: 190 } });
  assert.equal(nm._phoneAck.get('hax').base, 40);
  nm.conversationHistory.get('hax').push(row(190));
  await sync.sync();
  const e = last().phoneState.hax;
  assert.equal(e.seq, 190);
  assert.deepEqual(e.after, ['npc', 1189, row(189).text.length]);
  assert.equal(srv.cursor('hax'), 191);
});

test('hostile restore: markup and control characters stay text, junk cursors leave the contact unarmed', async () => {
  const evil = [{ type: 'npc', text: '<img src=x onerror=alert(1)>\u0007‮', timestamp: 1, read: true }];
  for (const seq of [{ hax: 'seven' }, { hax: -1 }, { hax: 0 }, { hax: 1.5 }, { hax: 1e9 }, { hax: null }, { ghost: 1 }, [], 'x', null]) {
    const { nm } = setup({ saved: { hax: { history: evil } }, seq });
    assert.equal(nm._phoneAck.has('hax'), false, `unarmed for ${JSON.stringify(seq)}`);
    assert.equal(nm.conversationHistory.get('hax')[0].text, evil[0].text);
    const out = nm.exportPhoneState({ onlyChanged: false, keyOf: stableJson }).hax;
    assert.ok(out.history[0].text.length <= 4000);
  }
  // hostile saved shapes: rows that are not objects never arm
  const { nm } = setup({ saved: { hax: { history: [] } }, seq: { hax: 0 } });
  nm.restorePhoneState({ weird: { history: [1, 'two', null] }, other: { history: 'nope' } }, { keyOf: stableJson, seq: { weird: 3, other: 5 } });
  assert.equal(nm._phoneAck.has('weird'), false);
  assert.equal(nm._phoneAck.has('other'), false);
  const armed = setup({ saved: { hax: { history: evil } }, seq: { hax: 1 } });
  assert.equal(armed.nm._phoneAck.get('hax').acked, 1, 'a usable cursor arms');
});

test('answer keys are used as map keys only: a hostile phoneSeq does not arm or create anything', async () => {
  const { nm, sync } = setup({ contacts: ['hax'] });
  srv.override = () => ({ success: true, phoneSeq: { hax: 2, '__proto__': 5, constructor: 1 } });
  nm.conversationHistory.set('hax', rows(2));
  await sync.sync();
  assert.equal(nm._phoneAck.get('hax').acked, 2);
  assert.equal(nm.npcs.size, 1);
  assert.equal(({}).polluted, undefined);
});

test('after for an undated row carries 0, and add has no null members', async () => {
  for (const stamp of [undefined, NaN, Infinity]) {
    const { nm, sync } = setup({ contacts: ['hax'] });
    const undated = { type: 'npc', text: 'no date', read: true };
    if (stamp !== undefined) undated.timestamp = stamp;
    nm.conversationHistory.set('hax', [undated]);
    await sync.sync();
    nm.conversationHistory.get('hax').push({ ...row(5), gameTime: NaN });
    await sync.sync();
    const e = last().phoneState.hax;
    assert.deepEqual(e.after, ['npc', 0, 7], `after for timestamp ${stamp}`);
    assert.ok(e.after.every(v => v !== null));
    assert.ok(e.add.every(r => Object.values(r).every(v => v !== null)), 'no null members in add');
    assert.equal(srv.cursor('hax'), 2, 'accepted by the stand-in server');
  }
});

// ---- round-2 pick 13: the pruned marker ----------------------------------------------------------

test('pruned marker: a thread over 150 rows is exported marked, a short one is not, and clearing drops it', async () => {
  const { nm } = setup({ contacts: ['hax'] });
  const npc = nm.npcs.get('hax');
  nm.conversationHistory.set('hax', rows(3));
  assert.equal('pruned' in nm._phoneStateEntry(npc), false);
  assert.equal(nm.isPhoneThreadPruned('hax'), false);
  // filtered count: 152 raw entries of which 3 are dropped by the sanitiser lose nothing
  nm.conversationHistory.set('hax', [...rows(149), { type: 'npc', text: '' }, { type: 'npc', text: '' }, { type: 'npc', text: '' }]);
  assert.equal('pruned' in nm._phoneStateEntry(npc), false);
  nm.conversationHistory.set('hax', rows(180));
  const entry = nm._phoneStateEntry(npc);
  assert.equal(entry.pruned, true);
  assert.equal(entry.history.length, 150);
  assert.equal(nm.isPhoneThreadPruned('hax'), false, 'rows still in memory: the line waits for a reload');
  nm.conversationHistory.set('hax', []);
  nm._phoneStateEntry(npc);
  assert.equal(nm.isPhoneThreadPruned('hax'), false);
});

test('pruned marker: restored from the server, it survives a reload round trip with no resend and no churn', async () => {
  const saved = { hax: { history: rows(150), pruned: true } };
  const { nm, sync } = setup({ saved, seq: { hax: 150 } });
  nm._applySavedPhoneState('hax');
  assert.equal(nm.isPhoneThreadPruned('hax'), true);
  assert.equal(thread(nm, 'hax').length, 150);
  await sync.sync();
  assert.equal(last()?.phoneState?.hax, undefined, 'nothing to send: the seed key matches the export');
  thread(nm, 'hax').push(row(150));
  await sync.sync();
  const sent = last().phoneState.hax;
  assert.equal(sent.seq, 150, 'one delta, not a whole form');
  assert.equal(sent.add.length, 1);
  assert.equal(nm.isPhoneThreadPruned('hax'), true);
});

test('pruned marker: a thread that grows past 150 rows in play goes on as a delta and stays marked', async () => {
  const saved = { hax: { history: rows(150) } };
  const { nm, sync } = setup({ saved, seq: { hax: 150 } });
  nm._applySavedPhoneState('hax');
  assert.equal(nm.isPhoneThreadPruned('hax'), false);
  thread(nm, 'hax').push(row(150));
  assert.equal(nm.isPhoneThreadPruned('hax'), false, 'not shown above rows that are still there');
  await sync.sync();
  assert.equal(last().phoneState.hax.seq, 150);
  assert.equal(nm.isPhoneThreadPruned('hax'), false);
});
