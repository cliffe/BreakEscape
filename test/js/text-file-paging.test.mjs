/**
 * Container note paging, slice 2: text files (EH1).
 * Run: node test/js/text-file-paging.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { note, setup, openBox, BOX, settle, current, slots, log, adds, warns, addSent, answerAdd } from './helpers/note-paging-harness.mjs';

const file = (id, name, extra = {}) => ({ type: 'text_file', id, name, takeable: true, text: `Text of ${name}`, ...extra });
const count = (name) => log.events.filter(e => e === name).length;
const click = async (i) => { slots()[i].click(); await settle(300); };
// a list slot's name is the aria-label on its parent (the image has no text)
const names = () => slots().map(s => s.parentElement.getAttribute('aria-label') || '');

test('D1: a click on a single takeable file opens the reader and takes it once', async () => {
    const f = file('rota', 'rota.txt');
    setup([f]);
    await openBox([f]);
    await click(0);
    assert.equal(log.fileOpens.length, 1, 'the reader opened (a silent take opens none)');
    assert.equal(adds.length, 1, 'taken once');
    assert.equal(count('item_picked_up:text_file'), 1);
    assert.equal(log.fileOpens[0]._readApplied, true);
    assert.equal(log.fileOpens[0].scenarioData.takeable, false, 'interactions.js must not take it a second time');
    // the harness has no main game scene, so the framework says so on every open
    const stray = warns.filter(w => !/Cannot disable main game input/.test(w));
    assert.equal(stray.length, 0, stray.join('|'));
});

// ---- Slice 2 R2 list: paging in the text reader --------------------------------------------
import { notesMod, textMod, closeViewer, dom } from './helpers/note-paging-harness.mjs';
import { readFileSync } from 'node:fs';

const rowCounter = () => document.querySelector('.notes-pager-counter')?.textContent;
const nextBtn = () => document.querySelector('.notes-pager-next');
const prevBtn = () => document.querySelector('.notes-pager-prev');
const fileName = () => current().getTestState().fileName;
const key = (k) => document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const MIXED = () => [
    note('n1', 'Memo A'),
    file('f1', 'rota.txt', { onRead: { setVariable: { rota_read: true } } }),
    file('f2', 'notice.txt', { takeable: false, observations: 'Pinned to the board' })
];

test('note -> Next -> takeable file: row, notice, one add, one read, no fetch', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(0);
    const fetches = log.fetches.length;
    nextBtn().click();
    await settle(400);
    assert.equal(fileName(), 'rota.txt');
    assert.equal(rowCounter(), '2 of 3 in Desk drawer');
    const st = current().getTestState();
    assert.match(st.pager.notice, /Added rota\.txt to inventory/);
    assert.match(st.pager.notice, /Added "Memo A" to your notes/, 'the note\'s notice is kept beside the file\'s (code R1 m1)');
    assert.equal(adds.length, 1);
    assert.equal(count('item_picked_up:text_file'), 1);
    assert.equal(count('global_variable_changed:rota_read'), 1, 'onRead fired once');
    const sprite = log.fileOpens[0];
    assert.equal(sprite._readApplied, true);
    assert.ok(sprite.pagerKey);
    assert.equal(log.fetches.length - fetches, 0, 'a hand-off opens the next reader with no container fetch');
});

test('file -> Next -> non-takeable file; Prev and Prev in place fire nothing', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(0);
    nextBtn().click();
    await settle(400);
    nextBtn().click();
    await settle(400);
    assert.equal(fileName(), 'notice.txt');
    assert.equal(adds.length, 1, 'nothing added for a non-takeable file');
    const before = [log.events.length, log.fetches.length, adds.length, log.alerts.length];
    prevBtn().click();
    await settle(50);
    assert.equal(fileName(), 'rota.txt');
    prevBtn().click();
    await settle(50);
    assert.equal(fileName(), 'Memo A', 'the note page in the text reader');
    assert.equal(document.querySelector('#minigame-notebook').style.display, 'none', 'Add to Notepad hidden for a note');
    assert.match(document.querySelector('#file-content').textContent, /Text of Memo A/);
    assert.deepEqual([log.events.length, log.fetches.length, adds.length, log.alerts.length], before, 'no events, fetches, adds or toasts');
    nextBtn().click();
    await settle(50);
    assert.equal(document.querySelector('#minigame-notebook').style.display, '');
    key('ArrowRight');
    await settle(50);
    assert.equal(fileName(), 'notice.txt');
    assert.match(document.querySelector('.file-observations p').textContent, /Pinned/);
});

test('X from a file reader: one fetch, the rest listed, the notice said once', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(1);
    const fetches = log.fetches.length;
    assert.match(current().getTestState().pager.notice, /Added rota\.txt to inventory/, 'the reader said it');
    assert.equal(window.pendingContainerReturn.takeNoticeShown, true);
    await closeViewer();
    await settle(300);
    assert.equal(log.fetches.length - fetches, 1);
    assert.equal(names().length, 2, 'the taken file is gone from the list');
    assert.ok(names().some(n => /notice/.test(n)), 'the helper reads real names');
    assert.ok(!names().some(n => /rota/.test(n)));
    const again = [...log.alerts.map(a => a.m), document.body.textContent].join('|').match(/Added rota\.txt to inventory/g) || [];
    assert.equal(again.length, 0, 'said once, in the reader, not again on the reopened list');
});

test('taking the last file closes to the world with one toast', async () => {
    const c = [file('f1', 'only.txt'), file('f2', 'second.txt')];
    setup(c);
    await openBox(c);
    await click(0);
    nextBtn().click();
    await settle(400);
    const fetches = log.fetches.length;
    await closeViewer();
    await settle(300);
    assert.equal(slots().length, 0, 'no empty list reopened');
    assert.equal(current(), null, 'nothing is open: the player is in the world');
    assert.equal(log.fetches.length, fetches, 'no container fetch on the way out');
    assert.equal(window.pendingContainerReturn, null, 'the return is spent');
    assert.equal(adds.length, 2, 'both files taken, once each');
    assert.equal(log.alerts.filter(a => /second\.txt/.test(a.m)).length, 0, 'the reader showed the notice, so no toast follows');
});

test('a single takeable file: the plain reader says the notice once', async () => {
    const f = file('rota', 'rota.txt');
    setup([f]);
    await openBox([f]);
    await click(0);
    assert.equal(current().getTestState().takeNotice, 'Added rota.txt to inventory');
    assert.equal(window.pendingContainerReturn.takeNoticeShown, true);
    const toasts = log.alerts.filter(a => /rota\.txt/.test(a.m));
    assert.equal(toasts.length, 0, 'no toast while the reader showed it');
    // what the player sees: the success line drawn in the reader (code R1 m6)
    assert.match(document.querySelector('.minigame-success-message')?.textContent || '', /Added rota\.txt to inventory/);
});

test('a file name with markup shows as text in the reader notice, never as HTML', async () => {
    const evil = '<img src=x onerror=1>.txt';
    const f = file('evil', evil);
    setup([f]);
    await openBox([f]);
    await click(0);
    const msg = document.querySelector('.minigame-success-message');
    assert.ok(msg, 'the notice is drawn');
    assert.equal(msg.querySelector('img'), null, 'no element built from the name');
    assert.ok(msg.textContent.includes(evil), 'the name reads literally');
});

test('blocked return, notice shown in the row: no reopen, no fetch, no second notice', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    await openBox(c);
    await click(0);
    const fetches = log.fetches.length;
    window.containerReturnBlocked = () => 'hit';   // set after the click: the add itself ran
    await closeViewer();
    await settle(300);
    delete window.containerReturnBlocked;
    assert.equal(adds.length, 1);
    assert.equal(slots().length, 0, 'the container stayed shut');
    assert.equal(current(), null);
    assert.equal(log.fetches.length, fetches, 'nothing was reloaded');
    assert.equal(window.pendingContainerReturn, null);
    assert.equal(log.alerts.filter(a => /a\.txt/.test(a.m)).length, 0, 'shown in the row, so no toast');
});

test('blocked return, notice never shown: the file is taken and the notice toasted once', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    await openBox(c);
    await click(0);
    window.pendingContainerReturn.takeNoticeShown = false;   // as if the reader had not drawn it
    window.containerReturnBlocked = () => 'hit';
    await closeViewer();
    await settle(300);
    delete window.containerReturnBlocked;
    assert.equal(slots().length, 0, 'the container stayed shut');
    assert.equal(log.alerts.filter(a => /Added a\.txt to inventory/.test(a.m)).length, 1, 'one toast');
});

test('failed add: the file stays in the list and the row says so', async () => {
    const c = MIXED();
    setup(c);
    log.refuseAdd = true;
    await openBox(c);
    await click(1);
    assert.match(current().getTestState().pager.notice, /Failed to add rota\.txt/);
    await closeViewer();
    await settle(300);
    assert.equal(slots().length, 3, 'all three still listed');
});

test('Notepad detour from a file keeps the paging row at the same index', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(1);
    const reader = current();
    const keyBefore = window.pendingContainerReturn.pager.key;
    reader.openNotepadWith('text_file', 'T', 'body', 'obs', 'Added');
    await settle(100);
    window.MinigameFramework.currentMinigame.closeByPlayer();
    await settle(400);
    assert.equal(fileName(), 'rota.txt');
    assert.equal(rowCounter(), '2 of 3 in Desk drawer');
    assert.equal(window.pendingContainerReturn.pager.key, keyBefore);
    nextBtn().click();
    await settle(400);
    assert.equal(fileName(), 'notice.txt', 'Next still hands off after the detour');
});

test('off-cases: a file in a PC folder offers Open/Copy/Move, with no reader, no row and no take', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    await openBox(c, { scenarioData: { id: 'fold', name: 'Folder', type: 'suitcase', locked: false }, sourcePcId: 'pc1' });
    await click(0);
    assert.equal(log.fileOpens.length, 0);
    assert.equal(document.querySelector('.notes-pager-row'), null);
    // (a file from a PC folder is not a silent take: the transfer dialog asks first)
    assert.ok(document.querySelector('.desktop-transfer-dialog'), 'the transfer dialog is what the click did');
    assert.equal(adds.length, 0, 'nothing is taken before the player chooses');
    assert.equal(current()._sceneType, 'container', 'the container is still the open window');
});

test('cameFrom: a stale return never matches a file with no id, and null never equals null', () => {
    const { TextFileMinigame } = textMod;
    const back = { containerItem: {}, contents: [], readerItemId: 'a', pager: { key: 'a' } };
    assert.equal(TextFileMinigame.cameFrom(back, 'x.txt', null, null), false);
    assert.equal(TextFileMinigame.cameFrom({ ...back, readerItemId: null, pager: null }, 'x.txt', null, null), false);
    assert.equal(TextFileMinigame.cameFrom(back, 'x.txt', 'a', null), true, 'the id the container recorded');
    assert.equal(TextFileMinigame.cameFrom(back, 'x.txt', 'b', null), false);
    assert.equal(TextFileMinigame.cameFrom(back, 'x.txt', null, back.pager), true, 'the session object');
});

test('both readers repeat the same counter text and paging target', () => {
    const session = { entries: [{ key: 'a', read: true }, { key: 'b', read: false }, { key: 'c', read: true }] };
    assert.equal(textMod.containerPagerText(1, 3, 'Tray'), notesMod.containerPagerText(1, 3, 'Tray'));
    for (const [from, dir] of [['a', 1], ['b', -1], ['c', 1], ['a', -1], ['zz', 1]]) {
        assert.deepEqual(textMod.pagerTarget(session, from, dir), notesMod.pagerTarget(session, from, dir));
    }
});

test('interactions.js passes pagerKey into the text-file params', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/interactions.js', import.meta.url), 'utf8');
    assert.match(src, /pagerKey:\s*sprite\.pagerKey\s*\|\|\s*null/);
});

test('world close: a notice the reader never showed is toasted once', async () => {
    const f = file('rota', 'rota.txt');
    setup([f]);
    await openBox([f]);
    await click(0);
    assert.equal(log.alerts.filter(a => /rota\.txt/.test(a.m)).length, 0);
    window.pendingContainerReturn.takeNoticeShown = false;   // as if the reader had not drawn it
    await closeViewer();
    await settle(300);
    assert.equal(slots().length, 0, 'no empty list reopened');
    assert.equal(log.alerts.filter(a => /Added rota\.txt to inventory/.test(a.m)).length, 1, 'one toast');
    assert.equal(adds.length, 1);
});

test('PC monitor: a file taken at open pages in .pc-file-pager, notice on the monitor line, X returns to the desktop', async () => {
    const c = MIXED();
    setup(c);
    const pcItem = { scenarioData: { id: 'laptop', name: 'Laptop', type: 'pc', locked: false } };
    await openBox(c, pcItem, false, true);
    assert.ok(document.querySelector('.pc-monitor'), 'the desktop draws a monitor');
    const entries = [...document.querySelectorAll('.desktop-icon')];
    assert.ok(entries.length >= 2, 'the desktop lists the items');
    const idx = entries.findIndex(e => /rota/.test(e.textContent));
    entries[idx].click();
    await settle(400);
    assert.ok(current().pcScreen, 'the reader is on the monitor');
    const row = document.querySelector('.pc-file-pager');
    assert.ok(row, 'paging row in the monitor');
    assert.equal(document.querySelector('.notes-pager-file-row, .notes-pager-row--file'), null, 'not the free-standing row');
    assert.match(row.textContent, /of 3/);
    assert.match(document.querySelector('.pc-file-message').textContent, /Added rota\.txt to inventory/);
    assert.equal(adds.length, 1);
    nextBtn().click();
    await settle(400);
    assert.equal(fileName(), 'notice.txt');
    assert.ok(document.querySelector('.pc-file-pager'), 'row still in the monitor after a hand-off');
    assert.equal(adds.length, 1);
    await closeViewer();
    await settle(400);
    assert.ok(document.querySelector('.pc-monitor'), 'X goes back to the desktop');
    assert.equal(current()?._sceneType, 'container');
});

// ---- Code R1 m3, N2, N5 ------------------------------------------------------------------------
test('m3: a refused add in the monitor shows in the error style', async () => {
    const c = MIXED();
    setup(c);
    log.refuseAdd = true;
    await openBox(c, { scenarioData: { id: 'laptop', name: 'Laptop', type: 'pc', locked: false } }, false, true);
    const icons = [...document.querySelectorAll('.desktop-icon')];
    icons[icons.findIndex(e => /rota/.test(e.textContent))].click();
    await settle(400);
    const line = document.querySelector('.pc-file-message');
    assert.match(line.textContent, /Failed to add rota\.txt/);
    assert.ok(line.classList.contains('pc-file-message-error'), 'error style, not success');
});

test('N5, N2: the row is labelled "Pages in", and says so when paging is dead', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(1);
    assert.match(document.querySelector('.notes-pager-row').getAttribute('aria-label'), /^Pages in Desk drawer$/);
    window.pendingContainerReturn = null;   // the return was cleared under the reader
    nextBtn().click();
    await settle(50);
    assert.equal(document.querySelector('.notes-pager-notice').textContent, 'Paging ended');
    assert.ok(nextBtn().disabled && prevBtn().disabled, 'both buttons are off');
});

// ---- Code R1 m2: a lone takeable file with no id --------------------------------------------
test('m2: a lone id-less takeable file keeps its notice and X returns to the container', async () => {
    const lone = { type: 'text_file', name: 'lone.txt', takeable: true, text: 'Text of lone.txt' };
    const c = [lone, { type: 'key', id: 'k1', name: 'Brass key', takeable: true }];
    setup(c);
    await openBox(c);
    await click(0);
    assert.equal(adds.length, 1);
    assert.match(current().getTestState().takeNotice, /Added lone\.txt to inventory/, 'the reader knows its return');
    await closeViewer();
    await settle(300);
    assert.equal(current()?._sceneType, 'container', 'X goes back to the container, not the world');
    assert.equal(slots().length, 1, 'only the key is left');
    assert.equal(log.alerts.filter(a => /lone\.txt/.test(a.m)).length, 0, 'the reader showed the notice, so no toast follows');
});

// ---- Code R1 M2: NPC mode (D1 drops from what the NPC holds) ------------------------------------
const NPC = { mode: 'npc', npcId: 'npc1', npcDisplayName: 'Nina', npcAvatar: null };
const openNpc = async (items) => {
    const held = [...items];
    window.npcManager = { getNPC: (id) => (id === 'npc1' ? { itemsHeld: held } : null) };
    // as npc-game-bridge showNPCInventory opens it: no `locked:false`, so the list is the one passed
    const pseudo = { scenarioData: { name: "Nina's Items", type: 'npc_inventory' }, name: 'NPC Inventory', objectId: 'npc_container_npc1' };
    window.pendingConversationReturn = { npcId: 'npc1', type: 'person-chat' };
    window.startContainerMinigame(pseudo, items, false, null, NPC);
    await settle(20);
    return held;
};
const changed = () => log.events.filter(e => e === 'npc_items_changed').length;

test('NPC mode: ok add drops the file once, a refused add keeps it, X returns to the list then the chat', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt'), note('n1', 'Memo A')];
    setup(c);
    const held = await openNpc(c);
    const fetches = log.fetches.length;
    await click(0);
    assert.equal(adds.length, 1);
    assert.equal(held.length, 2, 'spliced from itemsHeld once');
    assert.equal(changed(), 1, 'one npc_items_changed');
    await closeViewer();
    await settle(300);
    assert.equal(slots().length, 2);
    assert.ok(names().some(n => /b\.txt/.test(n)), 'the helper reads real names');
    assert.ok(!names().some(n => /a\.txt/.test(n)), 'the taken file is not listed');
    assert.equal(log.fetches.length, fetches, 'an NPC list reopens with no server fetch');
    // a refused add
    log.refuseAdd = true;
    await click(0);
    assert.equal(held.length, 2, 'a refused add holds on to the file');
    assert.equal(changed(), 1, 'no second event');
    await closeViewer();
    await settle(300);
    assert.equal(slots().length, 2, 'the refused file is still listed');
    assert.ok(names().some(n => /b\.txt/.test(n)));
    // X from the list goes back to the conversation
    current().complete(false);
    await settle(300);
    assert.equal(log.returnsToChat, 1);
    delete window.npcManager;
});

test('NPC mode: paging note to file inside the NPC list takes the file once', async () => {
    const c = [note('n1', 'Memo A'), file('f1', 'a.txt')];
    setup(c);
    const held = await openNpc(c);
    await click(0);
    nextBtn().click();
    await settle(400);
    assert.equal(fileName(), 'a.txt');
    assert.equal(adds.length, 1);
    assert.equal(changed(), 1);
    assert.ok(!held.includes(c[1]), 'the file left what the NPC holds');
    delete window.npcManager;
});

// ---- Code R1 M1: the add's server round trip -------------------------------------------------
test('M1: a minigame opened during the add stays open, the return is cleared, one toast', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    log.addDelayMs = 250;
    await openBox(c);
    slots()[0].click();
    await settle(50);
    assert.ok(current(), 'the container stays open while the add is out');
    window.startNotesMinigame({ scenarioData: { id: 'zz', type: 'notes', name: 'Other', text: 'Other text' } }, 'Other text', '');
    await settle(50);
    const other = current();
    assert.ok(other && other !== undefined);
    await settle(500);
    assert.equal(current(), other, 'the other minigame is still the open one');
    assert.equal(log.fileOpens.length, 0, 'the reader did not open over it');
    assert.equal(window.pendingContainerReturn, null, 'the return is cleared');
    assert.equal(adds.length, 1, 'the file was taken once');
    assert.equal(log.alerts.filter(a => /Added a\.txt to inventory/.test(a.m)).length, 1, 'one toast');
});

// ---- Delta R1 -----------------------------------------------------------------------------------
test('delta m1: note -> takeable file in a PC monitor with the add refused shows the error style', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c, { scenarioData: { id: 'laptop', name: 'Laptop', type: 'pc', locked: false } }, false, true);
    const icons = () => [...document.querySelectorAll('.desktop-icon')];
    icons()[icons().findIndex(e => /Memo A/.test(e.textContent))].click();
    await settle(400);
    log.refuseAdd = true;
    nextBtn().click();
    await settle(400);
    const line = document.querySelector('.pc-file-message');
    assert.match(line.textContent, /Added "Memo A" to your notes.*Failed to add rota\.txt/, 'the joined notice');
    assert.ok(line.classList.contains('pc-file-message-error'), 'a failure in the joined notice is not styled as success');
});

test('delta m2a: a second press on the same file during the add adds it once', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    log.addDelayMs = 250;
    await openBox(c);
    slots()[0].click();
    await settle(50);
    slots()[0].click();
    await settle(500);
    assert.equal(adds.length, 1, 'one add');
    assert.equal(log.fileOpens.length, 1, 'one reader');
});

test('delta m2b: a return blocked during the add opens no reader, clears the return, toasts once', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    log.addDelayMs = 250;
    await openBox(c);
    slots()[0].click();
    await settle(50);
    window.containerReturnBlocked = () => 'hit';
    await settle(500);
    delete window.containerReturnBlocked;
    assert.equal(adds.length, 1);
    assert.equal(log.fileOpens.length, 0, 'no reader');
    assert.equal(window.pendingContainerReturn, null, 'the return is cleared');
    assert.equal(log.alerts.filter(a => /Added a\.txt to inventory/.test(a.m)).length, 1, 'one toast');
});

test('delta m3: a stale note -> file hand-off toasts both notices once, joined', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(0);
    log.addDelayMs = 250;
    nextBtn().click();
    await settle(50);
    window.startNotesMinigame({ scenarioData: { id: 'zz', type: 'notes', name: 'Other', text: 'Other text' } }, 'Other text', '');
    await settle(500);
    assert.equal(log.fileOpens.length, 0, 'no reader');
    assert.equal(window.pendingContainerReturn, null);
    const said = log.alerts.filter(a => /rota\.txt/.test(a.m));
    assert.equal(said.length, 1, 'one toast');
    assert.match(said[0].m, /Added "Memo A" to your notes\. · Added rota\.txt to inventory/);
});

test('delta m3b: a blocked note -> file hand-off toasts both notices once, joined', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(0);
    log.holdAdds = true;
    nextBtn().click();
    await addSent(1);        // the hand-off has happened and the file's add is out
    assert.deepEqual(log.heldAdds.map(a => a.id), ['f1']);
    window.containerReturnBlocked = () => 'hit';
    await answerAdd(1);
    delete window.containerReturnBlocked;
    assert.equal(log.fileOpens.length, 0);
    const said = log.alerts.filter(a => /rota\.txt/.test(a.m));
    assert.equal(said.length, 1);
    assert.match(said[0].m, /Added "Memo A" to your notes\. · Added rota\.txt to inventory/);
});

test('delta N1: a file whose hand-back went stale while its container stayed open cannot be added again', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    log.holdAdds = true;
    await openBox(c);
    slots()[0].click();
    await addSent(1);
    slots()[1].click();      // overwrites the return: the first add comes back stale, container still open
    await addSent(2);
    await answerAdd(1);      // first add answered, second still out
    assert.equal(adds.length, 2);
    assert.equal(slots().length, 2, 'the container is still open, with the dropped file\'s slot');
    slots()[0].click();
    await settle(20);
    assert.equal(adds.length, 2, 'a later click on the dropped file adds nothing');
    await answerAdd(2);
});

test('delta N3: the focus request is spent once the reader has used it', async () => {
    const c = MIXED();
    setup(c);
    await openBox(c);
    await click(1);
    key('ArrowRight');
    await settle(400);
    assert.equal(fileName(), 'notice.txt');
    assert.equal(current().pager.focus, null, 'a later redraw does not steal focus again');
});

test('delta N2: X during the add is a stale close: no reader, one toast, return cleared', async () => {
    const c = [file('f1', 'a.txt'), file('f2', 'b.txt')];
    setup(c);
    log.addDelayMs = 250;
    await openBox(c);
    slots()[0].click();
    await settle(50);
    current().closeByPlayer();
    await settle(500);
    assert.equal(log.fileOpens.length, 0, 'no reader opened after the player closed');
    assert.equal(window.pendingContainerReturn, null, 'the return is cleared');
    assert.equal(log.alerts.filter(a => /Added a\.txt to inventory/.test(a.m)).length, 1, 'one toast');
    assert.equal(current(), null);
});

// ---- Short landscape (844x390): one button band, observations at the end of the text ---------
test('short landscape: one band for the buttons, observations whole at the end of the text', () => {
    const css = readFileSync(new URL('../../public/break_escape/css/text-file-minigame.css', import.meta.url), 'utf8');
    const at = css.indexOf('Short landscape (a phone on its side, 844x390');
    assert.ok(at > 0, 'the short landscape block is there');
    const block = css.slice(css.indexOf('@media (orientation: landscape) and (max-height: 640px)', at));
    assert.match(block, /\.pc-file-window > \.pc-file-toolbar \{\s*display: contents;/, 'Copy and Add join the band');
    assert.match(block, /\.pc-file-pager \{\s*grid-row: 2;/, 'Prev / Next share row 2');
    assert.match(block, /\.pc-file-status \{\s*display: none;/, 'the status bar goes');
    const obs = /\.pc-file-body \.pc-file-obs \{([^}]*)\}/.exec(block)?.[1] || '';
    assert.match(obs, /display: block/);
    assert.doesNotMatch(obs, /max-height|overflow(-[xy])?:/, 'never cut: the observations scroll with the text, whole');
    assert.match(block, /min-height: 44px/, 'the band\'s buttons are 44px tall');
    // outside the block the copy in the text is hidden, so laptop and upright phone keep the status bar
    assert.match(css.slice(0, at), /\.pc-file-body \.pc-file-obs \{\s*display: none;/);
});
